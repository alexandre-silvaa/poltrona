import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "@/app/providers/auth.provider";
import { Button } from "@/shared/components/ui/button";
import { AuthShell } from "../../components/auth-shell";
import { NewPasswordForm } from "../components/new-password-form";
import { RequestCodeForm } from "../components/request-code-form";
import { usePasswordReset } from "../hooks/use-password-reset";

export function ForgotPasswordPage() {
  const { isInitializing } = useAuth();

  if (isInitializing) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return <ForgotPassword />;
}

function ForgotPassword() {
  const { isAuthenticated } = useAuth();
  // Aceitar o código já inicia a sessão, antes da troca da senha. Por isso só
  // conta quem estava logado ao abrir a página.
  const [wasAuthenticated] = useState(isAuthenticated);
  const reset = usePasswordReset();

  if (wasAuthenticated) return <Navigate to="/" replace />;

  if (!reset.sentTo) {
    return (
      <AuthShell
        title="Recuperar acesso"
        description="Informe o e-mail da conta para receber um código e criar outra senha."
      >
        <RequestCodeForm
          form={reset.requestForm}
          isPending={reset.isRequesting}
          onSubmit={reset.onRequestCode}
        />
        <p className="text-muted-foreground">
          Lembrou a senha?{" "}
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

  return (
    <AuthShell
      title="Criar senha nova"
      description={`Se houver uma conta com ${reset.sentTo}, o código chega em alguns minutos.`}
    >
      <NewPasswordForm
        form={reset.passwordForm}
        isPending={reset.isChanging}
        onSubmit={reset.onChangePassword}
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          variant="outline"
          className="h-11 flex-1 bg-card"
          disabled={reset.resendIn > 0 || reset.isChanging}
          loading={reset.isRequesting}
          onClick={reset.onResend}
        >
          {reset.resendIn > 0 ? `Enviar outro código em ${reset.resendIn} s` : "Enviar outro código"}
        </Button>
        <Button
          variant="outline"
          className="h-11 flex-1 bg-card"
          disabled={reset.isChanging}
          onClick={reset.onChangeEmail}
        >
          Usar outro e-mail
        </Button>
      </div>
    </AuthShell>
  );
}
