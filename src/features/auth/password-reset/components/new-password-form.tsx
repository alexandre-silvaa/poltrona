import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/shared/components/ui/button";
import { AuthField } from "../../components/auth-field";
import { PASSWORD_HINT } from "../../schemas/password.schema";
import type { NewPasswordFormData } from "../schemas/password-reset.schema";

interface NewPasswordFormProps {
  form: UseFormReturn<NewPasswordFormData>;
  isPending: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export function NewPasswordForm({ form, isPending, onSubmit }: NewPasswordFormProps) {
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <AuthField
        id="code"
        label="Código do e-mail"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        disabled={isPending}
        error={errors.code?.message}
        {...register("code")}
      />
      <AuthField
        id="password"
        label="Senha nova"
        hint={PASSWORD_HINT}
        type="password"
        autoComplete="new-password"
        disabled={isPending}
        error={errors.password?.message}
        {...register("password")}
      />
      <AuthField
        id="confirmPassword"
        label="Repita a senha nova"
        type="password"
        autoComplete="new-password"
        disabled={isPending}
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
        {isPending ? "Trocando…" : "Trocar senha"}
      </Button>
    </form>
  );
}
