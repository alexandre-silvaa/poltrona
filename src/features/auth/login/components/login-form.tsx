import { Button } from "@/shared/components/ui/button";
import { AuthField } from "../../components/auth-field";
import { useLogin } from "../hooks/use-login";

export function LoginForm() {
  const { form, onSubmit, isPending } = useLogin();
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
        type="password"
        autoComplete="current-password"
        disabled={isPending}
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
        {isPending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
