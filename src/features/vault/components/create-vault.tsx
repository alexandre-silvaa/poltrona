import { AuthShell } from "@/features/auth/components/auth-shell";
import { Button } from "@/shared/components/ui/button";
import { useCodeCheck } from "../hooks/use-code-check";
import { useCreateVault } from "../hooks/use-create-vault";
import { ChoosePassphrase } from "./choose-passphrase";
import { CodeCheckFields } from "./code-check-fields";
import { RecoveryCode } from "./recovery-code";

export function CreateVault() {
  const { step, code, isPending, onPassphrase, onCodeSaved, onBackToCode, onConfirm } =
    useCreateVault();

  if (step === "passphrase") return <ChoosePassphrase onChoose={onPassphrase} />;

  if (step === "code") {
    return (
      <AuthShell
        title="Guarde o código de recuperação"
        description="Se você esquecer a frase, só este código abre o cofre. Sem os dois, ninguém recupera o que está guardado."
      >
        <RecoveryCode code={code} />
        <Button className="h-11 w-full text-base" onClick={onCodeSaved}>
          Guardei, continuar
        </Button>
      </AuthShell>
    );
  }

  return (
    <CheckCode code={code} isPending={isPending} onBack={onBackToCode} onConfirm={onConfirm} />
  );
}

interface CheckCodeProps {
  code: string;
  isPending: boolean;
  onBack: () => void;
  onConfirm: () => void;
}

function CheckCode({ code, isPending, onBack, onConfirm }: CheckCodeProps) {
  const { form, positions } = useCodeCheck(code);

  return (
    <AuthShell
      title="Confira o código guardado"
      description="Digite estas duas partes, lendo de onde você guardou."
    >
      <form onSubmit={form.handleSubmit(onConfirm)} className="space-y-4" noValidate>
        <CodeCheckFields form={form} positions={positions} disabled={isPending} />
        <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
          {isPending ? "Criando o cofre…" : "Criar o cofre"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full bg-card"
          disabled={isPending}
          onClick={onBack}
        >
          Ver o código de novo
        </Button>
      </form>
    </AuthShell>
  );
}
