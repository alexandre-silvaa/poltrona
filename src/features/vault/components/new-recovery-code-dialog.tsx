import { useState, type FormEvent } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { useNewRecoveryCode } from "../hooks/use-new-recovery-code";
import { vaultKeys } from "../lib/forget-opened-data";
import { CodeCheckFields } from "./code-check-fields";
import { RecoveryCode } from "./recovery-code";
import { SecretField } from "./secret-field";

interface NewRecoveryCodeDialogProps {
  open: boolean;
  onClose: () => void;
}

export function NewRecoveryCodeDialog({ open, onClose }: NewRecoveryCodeDialogProps) {
  // Fechar no meio esconderia se o código foi ativado.
  const isSaving = useIsMutating({ mutationKey: vaultKeys.change }) > 0;
  const [isLeaving, setIsLeaving] = useState(false);
  const close = () => {
    setIsLeaving(false);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !isSaving && setIsLeaving(true)}>
      <DialogContent className="sm:max-w-md">
        <NewRecoveryCode
          isLeaving={isLeaving}
          onLeave={() => setIsLeaving(true)}
          onStay={() => setIsLeaving(false)}
          onClose={close}
        />
      </DialogContent>
    </Dialog>
  );
}

interface NewRecoveryCodeProps {
  isLeaving: boolean;
  onLeave: () => void;
  onStay: () => void;
  onClose: () => void;
}

function NewRecoveryCode({ isLeaving, onLeave, onStay, onClose }: NewRecoveryCodeProps) {
  const { code, isSaved, check, passphraseForm, isPending, onSaved, onSubmit } =
    useNewRecoveryCode(onClose);

  // O papel novo é igual a um que vale. Quem sai precisa saber qual guardar.
  if (isLeaving) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Este código ainda não vale</DialogTitle>
          <DialogDescription>
            Se sair agora, jogue fora o código que apareceu aqui e guarde o antigo: é ele que
            continua abrindo o cofre.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Sair sem ativar
          </Button>
          <Button onClick={onStay}>Continuar</Button>
        </DialogFooter>
      </>
    );
  }

  if (!isSaved) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Guarde o código novo</DialogTitle>
          <DialogDescription>
            Ele só passa a valer no próximo passo, e não aparece de novo depois.
          </DialogDescription>
        </DialogHeader>
        <RecoveryCode code={code} />
        <DialogFooter>
          <Button variant="outline" onClick={onLeave}>
            Voltar
          </Button>
          <Button onClick={onSaved}>Guardei, continuar</Button>
        </DialogFooter>
      </>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void onSubmit();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Confira e ative</DialogTitle>
        <DialogDescription>
          O código antigo ainda abre o cofre para quem também tiver a senha da conta.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <CodeCheckFields form={check.form} positions={check.positions} disabled={isPending} />
        <SecretField
          id="code-passphrase"
          label="Frase do cofre"
          readOnly={isPending}
          error={passphraseForm.formState.errors.passphrase?.message}
          {...passphraseForm.register("passphrase")}
        />
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={onLeave}>
            Voltar
          </Button>
          <Button type="submit" loading={isPending}>
            {isPending ? "Ativando…" : "Ativar o código"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
