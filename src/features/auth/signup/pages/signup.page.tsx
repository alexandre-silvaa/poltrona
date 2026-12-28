import { Link } from "react-router-dom";
import { AuthShell } from "../../components/auth-shell";
import { SignUpForm } from "../components/signup-form";

export function SignUpPage() {
  return (
    <AuthShell title="Criar conta" description="Cada conta só acessa os próprios dados.">
      <SignUpForm />
      <p className="text-muted-foreground">
        Já tem conta?{" "}
        <Link
          to="/login"
          className="font-semibold text-primary underline underline-offset-4 hover:no-underline"
        >
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}
