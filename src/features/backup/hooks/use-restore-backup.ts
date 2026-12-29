import { yupResolver } from "@hookform/resolvers/yup";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { countOf } from "@/shared/utils/count-of";
import { countUnreadable, type BackupContent } from "../lib/backup-content";
import { BackupError } from "../lib/backup-error";
import { openBackupFile, readBackupFile } from "../lib/backup-file";
import { backupRepository } from "../repository/backup.repository";
import { openBackupSchema, type OpenBackupFormData } from "../schemas/backup.schema";
import { backupKeys } from "./backup.keys";

/** Primeiro abre e mostra o que tem na cópia. Só depois, se a conta estiver vazia, restaura. */
export function useRestoreBackup(onDone: () => void) {
  const client = useQueryClient();
  const form = useForm<OpenBackupFormData>({
    resolver: yupResolver(openBackupSchema),
    defaultValues: { files: null, kind: "passphrase", secret: "" },
  });

  const opening = useAppMutation({
    mutationKey: backupKeys.work,
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: async ({ files, kind, secret }: OpenBackupFormData) => {
      const file = readBackupFile(await files![0]!.text());
      const content = await openBackupFile(file, kind === "code" ? { code: secret } : { passphrase: secret });
      return {
        content,
        createdAt: file.createdAt,
        unreadable: countUnreadable(content),
        hasCustomers: await backupRepository.hasCustomers(),
      };
    },
    onError: (error) =>
      form.setError(error instanceof BackupError ? "files" : "secret", { message: getErrorMessage(error) }),
  });

  const restoring = useAppMutation({
    mutationKey: backupKeys.work,
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: (content: BackupContent) => backupRepository.restore(content),
    onSuccess: async (customers) => {
      toast.success(`${countOf(customers, "paciente restaurado", "pacientes restaurados")}.`);
      onDone();
      await client.invalidateQueries();
    },
  });

  return {
    form,
    opened: opening.data,
    isOpening: opening.isPending,
    isRestoring: restoring.isPending,
    restoreError: restoring.error && getErrorMessage(restoring.error),
    onOpen: form.handleSubmit((data) => opening.mutate(data)),
    onRestore: () => opening.data && restoring.mutate(opening.data.content),
  };
}
