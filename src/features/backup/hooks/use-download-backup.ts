import { yupResolver } from "@hookform/resolvers/yup";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useVaultAccess } from "@/features/vault/hooks/use-vault-access";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { vault } from "@/shared/vault/vault-session";
import { downloadFile } from "../lib/download-file";
import { backupFileName, makeBackup } from "../lib/make-backup";
import { backupRepository } from "../repository/backup.repository";
import { downloadBackupSchema, type DownloadBackupFormData } from "../schemas/backup.schema";
import { backupKeys } from "./backup.keys";

export function useDownloadBackup() {
  const access = useVaultAccess();
  const client = useQueryClient();
  const form = useForm<DownloadBackupFormData>({
    resolver: yupResolver(downloadBackupSchema),
    defaultValues: { passphrase: "" },
  });

  const mutation = useAppMutation({
    mutationKey: backupKeys.work,
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: async ({ passphrase }: DownloadBackupFormData) => {
      const { text, createdAt, customers, unreadable } = await makeBackup({
        access,
        repository: backupRepository,
        vault,
        passphrase,
      });
      const name = backupFileName(createdAt);
      downloadFile(text, name);
      // O arquivo já saiu. Sem a data, o pior que acontece é o aviso continuar na tela Hoje.
      await backupRepository.markDownloaded(createdAt).then(
        () => client.setQueryData(backupKeys.last, createdAt),
        () => undefined,
      );
      return { name, customers, unreadable };
    },
    onError: (error) => form.setError("passphrase", { message: getErrorMessage(error) }),
  });

  return {
    form,
    done: mutation.data,
    isPending: mutation.isPending,
    onSubmit: form.handleSubmit((data) => mutation.mutate(data)),
  };
}
