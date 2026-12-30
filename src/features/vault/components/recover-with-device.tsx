import { AuthField } from "@/features/auth/components/auth-field";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Button } from "@/shared/components/ui/button";
import { useRecoverWithDevice } from "../hooks/use-recover-with-device";
import { SecretField } from "./secret-field";

interface RecoverWithDeviceProps {
  onBack: () => void;
  onUseCode: () => void;
}

/** Só em aparelho autorizado: o código chega por e-mail e a pessoa cria outra frase. */
export function RecoverWithDevice({ onBack, onUseCode }: RecoverWithDeviceProps) {
  const recovery = useRecoverWithDevice();
  const {
    register,
    formState: { errors },
  } = recovery.form;

  if (!recovery.isSent) {
    return (
      <AuthShell
        title="Criar outra frase"
        description={`Este aparelho está autorizado. Enviamos um código para ${recovery.email} e você cria outra frase.`}
      >
        <div className="space-y-4">
          <Button
            className="h-11 w-full text-base"
            loading={recovery.isRequesting}
            onClick={recovery.onRequestCode}
          >
            {recovery.isRequesting ? "Enviando…" : "Enviar código"}
          </Button>
          <Button variant="outline" className="h-11 w-full bg-card" onClick={onUseCode}>
            Usar o código de recuperação
          </Button>
          <Button variant="outline" className="h-11 w-full bg-card" onClick={onBack}>
            Voltar
          </Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Criar outra frase"
      description={`O código chega em ${recovery.email} em alguns minutos.`}
    >
      <form onSubmit={recovery.onSubmit} className="space-y-4" noValidate>
        <AuthField
          id="code"
          label="Código do e-mail"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          readOnly={recovery.isPending}
          error={errors.code?.message}
          {...register("code")}
        />
        <SecretField
          id="passphrase"
          label="Frase nova"
          hint="Pelo menos 4 palavras. Anote antes de continuar."
          readOnly={recovery.isPending}
          error={errors.passphrase?.message}
          {...register("passphrase")}
        />
        <SecretField
          id="confirmation"
          label="Repita a frase nova"
          readOnly={recovery.isPending}
          error={errors.confirmation?.message}
          {...register("confirmation")}
        />
        <Button type="submit" className="h-11 w-full text-base" loading={recovery.isPending}>
          {recovery.isPending ? "Abrindo…" : "Abrir e trocar a frase"}
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 bg-card"
            disabled={recovery.resendIn > 0 || recovery.isPending}
            loading={recovery.isRequesting}
            onClick={recovery.onRequestCode}
          >
            {recovery.resendIn > 0 ? `Enviar outro em ${recovery.resendIn} s` : "Enviar outro código"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 bg-card"
            disabled={recovery.isPending}
            onClick={onBack}
          >
            Voltar
          </Button>
        </div>
      </form>
    </AuthShell>
  );
}
