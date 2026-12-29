import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createBackupRepository } from "./create-backup-repository";

/** Sem versão de demonstração: lá os dados são inventados e somem ao fechar. */
export const backupRepository = createBackupRepository(supabase, vault);
