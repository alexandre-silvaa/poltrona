import type { FormEvent } from "react";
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
import { CodeCheckFields } from "./code-check-fields";
import { RecoveryCode } from "./recovery-code";
import { SecretField } from "./secret-field";

interface NewRecoveryCodeDialogProps {
  open: boolean;
  onClose: () => void;
}

export function NewRecoveryCodeDialog({ open, onClose }: NewRecoveryCodeDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <NewRecoveryCode onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function NewRecoveryCode({ onClose }: { onClose: () => void }) {
  const { code, isSaved, check, passphraseForm, isPending, onSaved, onSubmit } =
    useNewRecoveryCode(onClose);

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
          <Button variant="outline" onClick={onClose}>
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
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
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
