import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/shared/@types/database.types";
import type { DeviceWrap } from "@/shared/vault/crypto/device-key";
import { VaultError } from "@/shared/vault/vault-error";

export type VaultDevice = { id: string; name: string; createdAt: string };

type NewDevice = { id: string; name: string } & DeviceWrap;
type ReleaseInput = { email: string; code: string; deviceId: string };

/**
 * `codeClient` faz um login à parte com o código do e-mail, só na memória. Assim
 * a permissão de 10 minutos não fica na sessão que a pessoa usa.
 */
export function createVaultDeviceRepository(
  client: SupabaseClient<Database>,
  codeClient: SupabaseClient<Database>,
) {
  // O código só vale uma vez. Se ele passou e o passo seguinte falhou, a próxima
  // tentativa não pede outro.
  let verified: string | null = null;

  return {
    async list(): Promise<VaultDevice[]> {
      const { data, error } = await client
        .from("vault_devices")
        .select("id, name, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at }));
    },

    async add({ id, name, sealed, serverPart }: NewDevice): Promise<void> {
      const { error } = await client
        .from("vault_devices")
        .insert({ id, name, sealed, server_part: serverPart });
      if (error) throw error;
    },

    async remove(id: string): Promise<void> {
      const { error } = await client.from("vault_devices").delete().eq("id", id);
      if (error) throw error;
    },

    async requestCode(email: string): Promise<void> {
      const { error } = await codeClient.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
      if (error) throw error;
    },

    /** Entrega a cópia do aparelho e a parte do servidor a quem recebeu o código. */
    async release({ email, code, deviceId }: ReleaseInput): Promise<DeviceWrap> {
      const attempt = `${email} ${code}`;
      if (verified !== attempt) {
        const { error } = await codeClient.auth.verifyOtp({ email, token: code, type: "email" });
        if (error) throw error;
        verified = attempt;
      }

      const { data, error } = await codeClient.rpc("release_vault_device", { p_device_id: deviceId });
      if (error) {
        // Passou dos 10 minutos: só um código novo resolve.
        if (error.code === "PL002") verified = null;
        throw error;
      }

      verified = null;
      // Se falhar, o login à parte some com a página do mesmo jeito.
      await codeClient.auth.signOut({ scope: "local" });

      const [device] = data;
      if (!device) throw new VaultError("vault_device_removed");
      return { sealed: device.sealed, serverPart: device.server_part };
    },
  };
}

export type VaultDeviceRepository = ReturnType<typeof createVaultDeviceRepository>;
