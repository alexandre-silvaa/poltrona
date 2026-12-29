import { useIsMutating } from "@tanstack/react-query";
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
import { backupKeys } from "../hooks/backup.keys";
import { useDownloadBackup } from "../hooks/use-download-backup";

interface DownloadBackupDialogProps {
  open: boolean;
  onClose: () => void;
}

export function DownloadBackupDialog({ open, onClose }: DownloadBackupDialogProps) {
  const isWorking = useIsMutating({ mutationKey: backupKeys.work }) > 0;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && !isWorking && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DownloadBackup onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function DownloadBackup({ onClose }: { onClose: () => void }) {
  const { form, done, isPending, onSubmit } = useDownloadBackup();

  if (done) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Cópia baixada</DialogTitle>
          <DialogDescription>
            Guarde o arquivo fora deste aparelho, em um pen drive ou na nuvem.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <p className="font-medium break-all">{done.name}</p>
          <p className="text-muted-foreground">
            Ela tem {countOf(done.customers, "paciente", "pacientes")} e abre com a frase que você
            acabou de digitar ou com o código de recuperação de hoje. Trocar um deles depois não muda
            esta cópia.
          </p>
          {done.unreadable > 0 && (
            <p className="font-medium text-destructive">
              {countOf(done.unreadable, "registro não abriu e foi", "registros não abriram e foram")}{" "}
              sem o conteúdo.
            </p>
          )}
        </div>
        <DialogFooter>
          <Button onClick={onClose}>Fechar</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Baixar cópia de segurança</DialogTitle>
        <DialogDescription>
          O arquivo sai cifrado: sem a frase ou o código de recuperação, ninguém lê o que tem nele.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <SecretField
          id="backup-passphrase"
          label="Frase do cofre"
          readOnly={isPending}
          error={form.formState.errors.passphrase?.message}
          {...form.register("passphrase")}
        />
        <DialogFooter>
          <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
            Voltar
          </Button>
          <Button type="submit" loading={isPending}>
            {isPending ? "Preparando…" : "Baixar cópia"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
