import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { generateRecoveryCode } from "@/shared/vault/crypto/recovery-code";
import { confirmPassphraseSchema, type ConfirmPassphraseFormData } from "../schemas/vault.schema";
import { useCodeCheck } from "./use-code-check";
import { vaultKeys } from "../lib/forget-opened-data";
import { useVaultAccess } from "./use-vault-access";

export function useNewRecoveryCode(onDone: () => void) {
  const access = useVaultAccess();
  const [code] = useState(generateRecoveryCode);
  const [isSaved, setIsSaved] = useState(false);
  const check = useCodeCheck(code);
  const passphraseForm = useForm<ConfirmPassphraseFormData>({
    resolver: yupResolver(confirmPassphraseSchema),
    defaultValues: { passphrase: "" },
  });

  const mutation = useAppMutation({
    mutationKey: vaultKeys.change,
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: ({ passphrase }: ConfirmPassphraseFormData) => access.replaceRecoveryCode(passphrase, code),
    onSuccess: () => {
      toast.success("Código novo pronto para uso.");
      onDone();
    },
    onError: (error) => passphraseForm.setError("passphrase", { message: getErrorMessage(error) }),
  });

  return {
    code,
    isSaved,
    check,
    passphraseForm,
    isPending: mutation.isPending,
    onSaved: () => setIsSaved(true),
    // Os dois formulários aparecem juntos: valida os dois antes de gravar.
    onSubmit: async () => {
      const isCodeOk = await check.form.trigger();
      const isPassphraseOk = await passphraseForm.trigger();
      if (isCodeOk && isPassphraseOk) mutation.mutate(passphraseForm.getValues());
    },
  };
}
