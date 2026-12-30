import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/shared/@types/database.types";
import type { VaultSession } from "@/shared/vault/vault-session";
import type { ProfessionalProfile, StoredProfile } from "../types/profile.types";

const TABLE = "professional_profiles";

/** O perfil é um só por conta, e a cifra é amarrada ao id dela. */
export function createSupabaseProfileRepository(client: SupabaseClient<Database>, vault: VaultSession) {
  async function readSealed(): Promise<string | null> {
    const { data, error } = await client.from(TABLE).select("sealed").maybeSingle();
    if (error) throw error;
    return data?.sealed ?? null;
  }

  return {
    /** `null` para quem ainda não preencheu. */
    async get(): Promise<StoredProfile | null> {
      const sealed = await readSealed();
      if (sealed === null) return null;
      return { content: await vault.tryUnseal<ProfessionalProfile>(TABLE, vault.ownerId(), sealed) };
    },

    async save(profile: ProfessionalProfile): Promise<void> {
      const ownerId = vault.ownerId();
      const sealed = await readSealed();
      // Falha se não abrir, para não apagar o original, e mantém o que esta versão não conhece.
      const stored = sealed && (await vault.unseal<ProfessionalProfile>(TABLE, ownerId, sealed));
      const { error } = await client.from(TABLE).upsert({
        owner_id: ownerId,
        sealed: await vault.seal(TABLE, ownerId, { ...(stored || null), ...profile }),
      });
      if (error) throw error;
    },
  };
}
