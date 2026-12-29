import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/shared/@types/database.types";
import type { PassphraseWrap, RecoveryWrap } from "@/shared/vault/crypto/wrapped-key";

type Stored<T> = { version: number; wrapped: T };

/** Cópias da chave, embrulhadas, da mais nova para a mais antiga. */
export type VaultKeys = {
  passphrase: Stored<PassphraseWrap>[];
  recovery: Stored<RecoveryWrap>[];
};

/** O banco só aceita incluir versões: nenhuma cópia é alterada nem apagada. */
export function createVaultKeyRepository(client: SupabaseClient<Database>) {
  return {
    async list(): Promise<VaultKeys> {
      const { data, error } = await client
        .from("vault_keys")
        .select("kind, version, wrapped")
        .order("version", { ascending: false });

      if (error) throw error;

      const ofKind = <T>(kind: string) =>
        data
          .filter((row) => row.kind === kind)
          .map((row) => ({ version: row.version, wrapped: row.wrapped as unknown as T }));
      return { passphrase: ofKind<PassphraseWrap>("passphrase"), recovery: ofKind<RecoveryWrap>("recovery") };
    },

    /** As duas cópias entram juntas ou nenhuma entra. */
    async create(passphrase: PassphraseWrap, recovery: RecoveryWrap): Promise<void> {
      const { error } = await client.from("vault_keys").insert([
        { kind: "passphrase", version: 1, wrapped: passphrase satisfies Json },
        { kind: "recovery", version: 1, wrapped: recovery satisfies Json },
      ]);
      if (error) throw error;
    },

    async add(
      kind: "passphrase" | "recovery",
      version: number,
      wrapped: PassphraseWrap | RecoveryWrap,
    ): Promise<void> {
      const { error } = await client
        .from("vault_keys")
        .insert({ kind, version, wrapped: wrapped satisfies Json });
      if (error) throw error;
    },
  };
}

export type VaultKeyRepository = ReturnType<typeof createVaultKeyRepository>;
