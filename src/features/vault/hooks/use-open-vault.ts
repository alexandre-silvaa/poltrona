import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { openSchema, type OpenFormData } from "../schemas/vault.schema";
import { useVaultAccess } from "./use-vault-access";

export function useOpenVault() {
  const access = useVaultAccess();
  const form = useForm<OpenFormData>({
    resolver: yupResolver(openSchema),
    defaultValues: { passphrase: "" },
  });

  const mutation = useAppMutation({
    // Sem isto, a frase digitada ficaria guardada no cache das mutações.
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: ({ passphrase }: OpenFormData) => access.openWithPassphrase(passphrase),
    onSuccess: ({ usedOldSecret }) => {
      if (usedOldSecret) toast.warning("Você abriu com uma frase antiga. A mais nova também abre.");
    },
    onError: (error) => form.setError("passphrase", { message: getErrorMessage(error) }),
  });

  return {
    form,
    isPending: mutation.isPending,
    onSubmit: form.handleSubmit((data) => mutation.mutate(data)),
  };
}
