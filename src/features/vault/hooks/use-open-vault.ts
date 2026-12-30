import { yupResolver } from "@hookform/resolvers/yup";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { vaultKeys } from "../lib/forget-opened-data";
import { openSchema, type OpenFormData } from "../schemas/vault.schema";
import { useVaultAccess } from "./use-vault-access";
import { useIsDeviceAuthorized } from "./use-vault-devices";

export function useOpenVault() {
  const access = useVaultAccess();
  const queryClient = useQueryClient();
  const { data: isDeviceAuthorized } = useIsDeviceAuthorized();
  // Sem resposta, não oferece: poderia repetir um aparelho que já está na lista.
  const canAuthorize = isDeviceAuthorized === false;
  const form = useForm<OpenFormData>({
    resolver: yupResolver(openSchema),
    defaultValues: { passphrase: "", authorizeDevice: true },
  });

  const mutation = useAppMutation({
    // Sem isto, a frase digitada ficaria guardada no cache das mutações.
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: ({ passphrase, authorizeDevice }: OpenFormData) =>
      access.openWithPassphrase(passphrase, { authorizeDevice: canAuthorize && authorizeDevice }),
    onSuccess: ({ usedOldSecret, deviceError }, { authorizeDevice }) => {
      if (deviceError) {
        toast.warning("O cofre abriu, mas este aparelho não foi autorizado.", {
          description: getErrorMessage(deviceError),
        });
      } else if (canAuthorize && authorizeDevice) {
        queryClient.setQueryData(vaultKeys.thisDevice, true);
      }
      if (usedOldSecret) toast.warning("Você abriu com uma frase antiga. A mais nova também abre.");
    },
    onError: (error) => form.setError("passphrase", { message: getErrorMessage(error) }),
  });

  return {
    form,
    canAuthorize,
    isDeviceAuthorized: isDeviceAuthorized === true,
    isPending: mutation.isPending,
    onSubmit: form.handleSubmit((data) => mutation.mutate(data)),
  };
}
