import { useIsMutating } from "@tanstack/react-query";
import { useWatch } from "react-hook-form";
import { AuthField } from "@/features/auth/components/auth-field";
import { SecretField } from "@/features/vault/components/secret-field";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { countOf } from "@/shared/utils/count-of";
import { formatFullDay } from "@/shared/utils/date";
import { backupKeys } from "../hooks/backup.keys";
import { useRestoreBackup } from "../hooks/use-restore-backup";

interface RestoreBackupDialogProps {
  open: boolean;
  onClose: () => void;
}

export function RestoreBackupDialog({ open, onClose }: RestoreBackupDialogProps) {
  // Fechar no meio esconderia se a restauração deu certo.
  const isWorking = useIsMutating({ mutationKey: backupKeys.work }) > 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !isWorking && onClose()}>
      <DialogContent className="sm:max-w-md">
        <RestoreBackup onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function RestoreBackup({ onClose }: { onClose: () => void }) {
  const restore = useRestoreBackup(onClose);
  return restore.opened ? (
    <OpenedBackup {...restore} opened={restore.opened} onClose={onClose} />
  ) : (
    <OpenBackupForm {...restore} onClose={onClose} />
  );
}

type Restore = ReturnType<typeof useRestoreBackup> & { onClose: () => void };

function OpenBackupForm({ form, isOpening, onOpen, onClose }: Restore) {
  const {
    register,
    formState: { errors },
  } = form;
  const usesCode = useWatch({ control: form.control, name: "kind" }) === "code";
  const secretProps = {
    readOnly: isOpening,
    error: errors.secret?.message,
    ...register("secret"),
  };

  const switchKind = () => {
    form.setValue("kind", usesCode ? "passphrase" : "code");
    form.setValue("secret", "");
    form.clearErrors("secret");
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Abrir uma cópia</DialogTitle>
        <DialogDescription>
          Primeiro você vê o que tem nela. Nada muda na conta até você confirmar.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={onOpen} className="space-y-4" noValidate>
        <AuthField
          id="backup-file"
          label="Arquivo da cópia"
          type="file"
          accept=".json,application/json"
          className="h-11 bg-card py-1.5 file:mr-3"
          disabled={isOpening}
          error={errors.files?.message}
          {...register("files")}
        />
        {usesCode ? (
          <AuthField
            key="code"
            id="backup-secret"
            label="Código de recuperação do dia da cópia"
            hint="7 partes de 4. Os traços são opcionais."
            type="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            {...secretProps}
          />
        ) : (
          <SecretField
            key="passphrase"
            id="backup-secret"
            label="Frase do dia da cópia"
            hint="A que você usava quando baixou o arquivo."
            {...secretProps}
          />
        )}
        <Button type="button" variant="link" className="p-0 underline" disabled={isOpening} onClick={switchKind}>
          {usesCode ? "Usar a frase" : "Usar o código de recuperação"}
        </Button>
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isOpening} onClick={onClose}>
            Voltar
          </Button>
          <Button type="submit" loading={isOpening}>
            {isOpening ? "Abrindo…" : "Abrir cópia"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

function OpenedBackup({
  opened,
  isRestoring,
  restoreError,
  onRestore,
  onClose,
}: Restore & { opened: NonNullable<Restore["opened"]> }) {
  const { content, createdAt, unreadable, hasCustomers } = opened;
  const customers = countOf(content.customers.length, "paciente", "pacientes");
  const isEmpty = content.customers.length === 0;
  const canRestore = !isEmpty && !hasCustomers;

  return (
    <>
      <DialogHeader>
        <DialogTitle>Cópia de {formatFullDay(new Date(createdAt))}</DialogTitle>
        <DialogDescription>
          {isEmpty
            ? "Ela abriu, mas não tem nenhum paciente."
            : `Ela abriu e tem ${customers} e ${countOf(content.payments.length, "cobrança", "cobranças")}.`}
        </DialogDescription>
      </DialogHeader>
      {unreadable > 0 && (
        <p>
          {countOf(unreadable, "registro já não abria", "registros já não abriam")} quando ela foi
          baixada e {unreadable === 1 ? "volta" : "voltam"} sem o conteúdo.
        </p>
      )}
      {!isEmpty && hasCustomers && (
        <p className="text-muted-foreground">
          Esta conta já tem pacientes. Só dá para restaurar em uma conta vazia, para não misturar nem
          apagar nada.
        </p>
      )}
      {restoreError && (
        <p role="alert" className="font-medium text-destructive">
          {restoreError}
        </p>
      )}
      <DialogFooter>
        <Button variant={canRestore ? "outline" : "default"} disabled={isRestoring} onClick={onClose}>
          Fechar
        </Button>
        {canRestore && (
          <Button loading={isRestoring} onClick={onRestore}>
            {isRestoring ? "Restaurando…" : `Restaurar ${customers}`}
          </Button>
        )}
      </DialogFooter>
    </>
  );
}
