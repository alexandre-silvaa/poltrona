import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAuth } from "@/app/providers/auth.provider";
import { RESEND_SECONDS } from "@/features/auth/schemas/email-code.schema";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { useCountdown } from "@/shared/hooks/use-countdown";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { vaultDeviceRepository } from "../repository/vault-device.repository";
import { deviceRecoverSchema, type DeviceRecoverFormData } from "../schemas/vault.schema";
import { useVaultAccess } from "./use-vault-access";

export function useRecoverWithDevice() {
  const access = useVaultAccess();
  const { user } = useAuth();
  const email = user?.email ?? "";
  const [isSent, setIsSent] = useState(false);
  const { secondsLeft: resendIn, start: startCountdown } = useCountdown();

  const form = useForm<DeviceRecoverFormData>({
    resolver: yupResolver(deviceRecoverSchema),
    defaultValues: { code: "", passphrase: "", confirmation: "" },
  });

  const requestCode = useAppMutation({
    mutationFn: () => vaultDeviceRepository.requestCode(email),
    onSuccess: () => {
      setIsSent(true);
      startCountdown(RESEND_SECONDS);
    },
  });

  const recover = useAppMutation({
    gcTime: 0,
    meta: { showsOwnError: true },
    mutationFn: ({ code, passphrase }: DeviceRecoverFormData) =>
      access.recoverWithDevice({ email, code, newPassphrase: passphrase }),
    onSuccess: ({ isPassphraseSaved }) => {
      if (isPassphraseSaved) toast.success("Cofre aberto. A frase nova já vale.");
      else {
        toast.warning("O cofre abriu, mas a frase nova não foi salva.", {
          description: "Para tentar de novo, tranque o cofre e peça outro código.",
          duration: Infinity,
          closeButton: true,
        });
      }
    },
    onError: (error) => form.setError("code", { message: getErrorMessage(error) }),
  });

  return {
    email,
    isSent,
    resendIn,
    form,
    isRequesting: requestCode.isPending,
    isPending: recover.isPending,
    onRequestCode: () => requestCode.mutate(),
    onSubmit: form.handleSubmit((data) => recover.mutate(data)),
  };
}
