import { Button } from "@/shared/components/ui/button";
import { AuthField } from "../../components/auth-field";
import { PASSWORD_HINT } from "../../schemas/password.schema";
import { useSignUp } from "../hooks/use-signup";

export function SignUpForm() {
  const { form, onSubmit, isPending } = useSignUp();
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <AuthField
        id="name"
        label="Nome completo"
        type="text"
        autoComplete="name"
        disabled={isPending}
        error={errors.name?.message}
        {...register("name")}
      />
      <AuthField
        id="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        disabled={isPending}
        error={errors.email?.message}
        {...register("email")}
      />
      <AuthField
        id="password"
        label="Senha"
        hint={PASSWORD_HINT}
        type="password"
        autoComplete="new-password"
        disabled={isPending}
        error={errors.password?.message}
        {...register("password")}
      />
      <AuthField
        id="confirmPassword"
        label="Repita a senha"
        type="password"
        autoComplete="new-password"
        disabled={isPending}
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />
      <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
        {isPending ? "Criando conta…" : "Criar conta"}
      </Button>
    </form>
  );
}
