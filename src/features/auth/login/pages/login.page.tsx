import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { AuthShell } from "../../components/auth-shell";
import { LoginForm } from "../components/login-form";

export function LoginPage() {
  return (
    <AuthShell
      title="Entrar"
      description="Use o e-mail e a senha da sua conta."
      footer={
        <div className="space-y-2">
          <Button
            variant="outline"
            className="h-11 w-full bg-card text-base"
            nativeButton={false}
            render={<Link to="/demo" />}
          >
            Ver demonstração
          </Button>
          <p className="text-sm text-muted-foreground">Pacientes inventados, sem criar conta.</p>
        </div>
      }
    >
      <LoginForm />
      <p>
        <Link
          to="/forgot-password"
          className="font-semibold text-primary underline underline-offset-4 hover:no-underline"
        >
          Esqueci minha senha
        </Link>
      </p>
      <p className="text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link
          to="/signup"
          className="font-semibold text-primary underline underline-offset-4 hover:no-underline"
        >
          Criar conta
        </Link>
      </p>
    </AuthShell>
  );
}
