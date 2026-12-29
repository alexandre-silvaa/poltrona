import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { createVaultKeyRepository } from "./create-vault-key-repository";

/** Sem versão de demonstração: lá os dados são inventados e não há cofre. */
export const vaultKeyRepository = createVaultKeyRepository(supabase);
