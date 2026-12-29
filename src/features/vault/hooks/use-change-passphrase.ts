import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { changePassphraseSchema, type ChangePassphraseFormData } from "../schemas/vault.schema";
import { vaultKeys } from "../lib/forget-opened-data";
import { useVaultAccess } from "./use-vault-access";

export function useChangePassphrase(onDone: () => void) {
  const access = useVaultAccess();
  const form = useForm<ChangePassphraseFormData>({
    resolver: yupResolver(changePassphraseSchema),
    defaultValues: { current: "", passphrase: "", confirmation: "" },
  });

  const mutation = useAppMutation({
    mutationKey: vaultKeys.change,
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: ({ current, passphrase }: ChangePassphraseFormData) =>
      access.changePassphrase(current, passphrase),
    onSuccess: () => {
      toast.success("Frase trocada.");
      onDone();
    },
    onError: (error) => form.setError("current", { message: getErrorMessage(error) }),
  });

  return {
    form,
    isPending: mutation.isPending,
    onSubmit: form.handleSubmit((data) => mutation.mutate(data)),
  };
}
