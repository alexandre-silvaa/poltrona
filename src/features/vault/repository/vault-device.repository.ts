import { supabase, supabaseForEmailCode } from "@/shared/infrastructure/supabase/supabase.client";
import { createVaultDeviceRepository } from "./create-vault-device-repository";

/** Sem versão de demonstração: lá não há cofre. */
export const vaultDeviceRepository = createVaultDeviceRepository(supabase, supabaseForEmailCode);
