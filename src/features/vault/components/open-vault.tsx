import { useState } from "react";
import { AuthField } from "@/features/auth/components/auth-field";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Button } from "@/shared/components/ui/button";
import { useOpenVault } from "../hooks/use-open-vault";
import { useRecoverVault } from "../hooks/use-recover-vault";
import { SecretField } from "./secret-field";
import { SignOutButton } from "./sign-out-button";

export function OpenVault() {
  const [isRecovering, setIsRecovering] = useState(false);
  return isRecovering ? (
    <RecoverWithCode onBack={() => setIsRecovering(false)} />
  ) : (
    <OpenWithPassphrase onForgot={() => setIsRecovering(true)} />
  );
}

function OpenWithPassphrase({ onForgot }: { onForgot: () => void }) {
  const { form, isPending, onSubmit } = useOpenVault();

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
        <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
          {isPending ? "Abrindo…" : "Abrir"}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full bg-card"
          disabled={isPending}
          onClick={onForgot}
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
          hint="Pelo menos 16 caracteres. Anote antes de continuar."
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
