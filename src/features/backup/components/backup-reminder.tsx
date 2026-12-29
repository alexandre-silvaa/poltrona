import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { formatFullDay } from "@/shared/utils/date";
import { useBackupReminder } from "../hooks/use-backup-status";

/** Aparece na tela Hoje quando há pacientes e a última cópia passou do prazo. */
export function BackupReminder() {
  const reminder = useBackupReminder();
  if (!reminder) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl bg-highlight px-5 py-4 text-highlight-foreground sm:px-6">
      <p className="max-w-[60ch]">
        {reminder.last
          ? `A última cópia de segurança é de ${formatFullDay(new Date(reminder.last))}.`
          : "Você ainda não tem uma cópia de segurança dos seus pacientes."}
      </p>
      <Button variant="outline" className="bg-card" nativeButton={false} render={<Link to="/vault" />}>
        Baixar no Cofre
      </Button>
    </div>
  );
}
