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
import { useChangePassphrase } from "../hooks/use-change-passphrase";
import { vaultKeys } from "../lib/forget-opened-data";
import { SecretField } from "./secret-field";

interface ChangePassphraseDialogProps {
  open: boolean;
  onClose: () => void;
}

export function ChangePassphraseDialog({ open, onClose }: ChangePassphraseDialogProps) {
  // Fechar no meio esconderia se a troca deu certo.
  const isSaving = useIsMutating({ mutationKey: vaultKeys.change }) > 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Trocar a frase</DialogTitle>
          <DialogDescription>
            A frase antiga ainda abre o cofre para quem também tiver a senha da conta. Se alguém
            descobriu a frase, troque a senha também.
          </DialogDescription>
        </DialogHeader>
        <ChangePassphraseForm onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function ChangePassphraseForm({ onClose }: { onClose: () => void }) {
  const { form, isPending, onSubmit } = useChangePassphrase(onClose);
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <SecretField
        id="current"
        label="Frase atual"
        readOnly={isPending}
        error={errors.current?.message}
        {...register("current")}
      />
      <SecretField
        id="new-passphrase"
        label="Frase nova"
        hint="Pelo menos 4 palavras. Anote antes de trocar."
        readOnly={isPending}
        error={errors.passphrase?.message}
        {...register("passphrase")}
      />
      <SecretField
        id="new-confirmation"
        label="Repita a frase nova"
        readOnly={isPending}
        error={errors.confirmation?.message}
        {...register("confirmation")}
      />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
          Voltar
        </Button>
        <Button type="submit" loading={isPending}>
          {isPending ? "Trocando…" : "Trocar a frase"}
        </Button>
      </DialogFooter>
    </form>
  );
}
