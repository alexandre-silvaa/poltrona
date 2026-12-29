import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { recoverSchema, type RecoverFormData } from "../schemas/vault.schema";
import { useVaultAccess } from "./use-vault-access";

export function useRecoverVault() {
  const access = useVaultAccess();
  const form = useForm<RecoverFormData>({
    resolver: yupResolver(recoverSchema),
    defaultValues: { code: "", passphrase: "", confirmation: "" },
  });

  const mutation = useAppMutation({
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: ({ code, passphrase }: RecoverFormData) => access.recover(code, passphrase),
    onSuccess: ({ isPassphraseSaved }) => {
      if (isPassphraseSaved) toast.success("Cofre aberto. A frase nova já vale.");
      else {
        toast.warning("O cofre abriu, mas a frase nova não foi salva.", {
          description: "Guarde o código: você vai precisar dele de novo para abrir e escolher a frase.",
          duration: Infinity,
          closeButton: true,
        });
      }
    },
    onError: (error) => form.setError("code", { message: getErrorMessage(error) }),
  });

  return {
    form,
    isPending: mutation.isPending,
    onSubmit: form.handleSubmit((data) => mutation.mutate(data)),
  };
}
