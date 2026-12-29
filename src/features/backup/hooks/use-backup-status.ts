import { useAppQuery } from "@/shared/hooks/use-app-query";
import { isBackupOverdue } from "../lib/make-backup";
import { backupRepository } from "../repository/backup.repository";
import { backupKeys } from "./backup.keys";

export function useLastBackup() {
  return useAppQuery({ queryKey: backupKeys.last, queryFn: () => backupRepository.lastBackupAt() });
}

export function useHasCustomers() {
  return useAppQuery({
    queryKey: backupKeys.hasCustomers,
    queryFn: () => backupRepository.hasCustomers(),
    // Cadastrar um paciente muda a resposta.
    staleTime: 0,
  });
}

/** `null` quando não há o que lembrar, inclusive se a resposta ainda não chegou. */
export function useBackupReminder(): { last: string | null } | null {
  const { data: last } = useLastBackup();
  const { data: hasCustomers } = useHasCustomers();
  return hasCustomers && last !== undefined && isBackupOverdue(last) ? { last } : null;
}
