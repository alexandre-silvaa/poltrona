import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { useCountdown } from "@/shared/hooks/use-countdown";
import { RESEND_SECONDS } from "../../schemas/email-code.schema";
import { passwordResetRepository } from "../repository/password-reset.repository";
import {
  newPasswordSchema,
  requestCodeSchema,
  type NewPasswordFormData,
  type RequestCodeFormData,
} from "../schemas/password-reset.schema";

export function usePasswordReset() {
  const navigate = useNavigate();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { secondsLeft: resendIn, start: startCountdown } = useCountdown();

  const requestForm = useForm<RequestCodeFormData>({
    resolver: yupResolver(requestCodeSchema),
    defaultValues: { email: "" },
  });
  const passwordForm = useForm<NewPasswordFormData>({
    resolver: yupResolver(newPasswordSchema),
    defaultValues: { code: "", password: "", confirmPassword: "" },
  });

  const requestCode = useAppMutation({
    mutationFn: (email: string) => passwordResetRepository.requestCode(email),
    onSuccess: (_data, email) => {
      setSentTo(email);
      startCountdown(RESEND_SECONDS);
    },
  });

  const changePassword = useAppMutation({
    mutationFn: passwordResetRepository.changePassword,
    onSuccess: ({ othersSignedOut }) => {
      if (othersSignedOut) toast.success("Senha trocada.");
      else toast.warning("Senha trocada, mas os outros aparelhos continuam conectados.");
      navigate("/", { replace: true });
    },
  });

  return {
    sentTo,
    resendIn,
    requestForm,
    passwordForm,
    isRequesting: requestCode.isPending,
    isChanging: changePassword.isPending,
    onRequestCode: requestForm.handleSubmit(({ email }) => requestCode.mutate(email)),
    onChangePassword: passwordForm.handleSubmit(({ code, password }) => {
      if (sentTo) changePassword.mutate({ email: sentTo, code, password });
    }),
    onResend: () => {
      if (sentTo) requestCode.mutate(sentTo);
    },
    onChangeEmail: () => {
      setSentTo(null);
      passwordForm.reset();
    },
  };
}
