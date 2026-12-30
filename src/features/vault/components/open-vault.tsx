import { useState } from "react";
import { AuthField } from "@/features/auth/components/auth-field";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Button } from "@/shared/components/ui/button";
import { useOpenVault } from "../hooks/use-open-vault";
import { useRecoverVault } from "../hooks/use-recover-vault";
import { RecoverWithDevice } from "./recover-with-device";
import { SecretField } from "./secret-field";
import { SignOutButton } from "./sign-out-button";

type Way = "passphrase" | "device" | "code";

export function OpenVault() {
  const [way, setWay] = useState<Way>("passphrase");
  const onBack = () => setWay("passphrase");

  if (way === "device") {
    return <RecoverWithDevice onBack={onBack} onUseCode={() => setWay("code")} />;
  }
  if (way === "code") return <RecoverWithCode onBack={onBack} />;
  return <OpenWithPassphrase onForgot={(isAuthorized) => setWay(isAuthorized ? "device" : "code")} />;
}

interface OpenWithPassphraseProps {
  onForgot: (isDeviceAuthorized: boolean) => void;
}

function OpenWithPassphrase({ onForgot }: OpenWithPassphraseProps) {
  const { form, canAuthorize, isDeviceAuthorized, isPending, onSubmit } = useOpenVault();

  return (
    <AuthShell
      title="Abra o cofre"
      description="Digite a frase que você criou. Ela não é a senha da conta."
      footer={<SignOutButton />}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <SecretField
          id="passphrase"
          label="Frase do cofre"
          autoFocus
          readOnly={isPending}
          error={form.formState.errors.passphrase?.message}
          {...form.register("passphrase")}
        />
        {canAuthorize && (
          <label className="flex items-start gap-3 text-base">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-primary"
              disabled={isPending}
              {...form.register("authorizeDevice")}
            />
            <span>
              Autorizar este aparelho
              <span className="mt-0.5 block text-sm text-muted-foreground">
                Se esquecer a frase, você cria outra aqui com um código por e-mail. Desmarque em
                computador que outras pessoas usam.
              </span>
            </span>
          </label>
        )}
        <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
          {isPending ? "Abrindo…" : "Abrir"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full bg-card"
          disabled={isPending}
          onClick={() => onForgot(isDeviceAuthorized)}
        >
          Esqueci a frase
        </Button>
      </form>
    </AuthShell>
  );
}

function RecoverWithCode({ onBack }: { onBack: () => void }) {
  const { form, isPending, onSubmit } = useRecoverVault();
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <AuthShell
      title="Recuperar com o código"
      description="Digite o código que você guardou ao criar o cofre e escolha uma frase nova."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <AuthField
          id="code"
          label="Código de recuperação"
          hint="7 partes de 4. Os traços são opcionais."
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          autoFocus
          readOnly={isPending}
          error={errors.code?.message}
          {...register("code")}
        />
        <SecretField
          id="passphrase"
          label="Frase nova"
          hint="Pelo menos 4 palavras. Anote antes de continuar."
          readOnly={isPending}
          error={errors.passphrase?.message}
          {...register("passphrase")}
        />
        <SecretField
          id="confirmation"
          label="Repita a frase nova"
          readOnly={isPending}
          error={errors.confirmation?.message}
          {...register("confirmation")}
        />
        <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
          {isPending ? "Abrindo…" : "Abrir e trocar a frase"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full bg-card"
          disabled={isPending}
          onClick={onBack}
        >
          Voltar
        </Button>
      </form>
    </AuthShell>
  );
}
