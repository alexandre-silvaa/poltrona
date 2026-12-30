import { useHasNote } from "@/features/session-notes/hooks/use-has-note";
import { Button } from "@/shared/components/ui/button";
import { DialogFooter } from "@/shared/components/ui/dialog";
import { useRemoveSession } from "../hooks/use-schedule-actions";
import type { ScheduledSession } from "../types/schedule.types";

interface RemoveSessionStepProps {
  session: ScheduledSession;
  onDone: () => void;
  onBack: () => void;
}

export function RemoveSessionStep({ session, onDone, onBack }: RemoveSessionStepProps) {
  const { data: hasNote, error, refetch } = useHasNote(session.appointmentId, true);
  const remove = useRemoveSession();

  if (error) {
    return (
      <>
        <p role="alert">Não foi possível conferir se esta sessão tem evolução.</p>
        <DialogFooter>
          <Button variant="outline" onClick={onBack}>
            Voltar
          </Button>
          <Button onClick={() => refetch()}>Tentar novamente</Button>
        </DialogFooter>
      </>
    );
  }

  if (hasNote) {
    return (
      <>
        <p role="alert">
          Esta sessão tem evolução e não pode ser excluída: a evolução é o registro do atendimento. Se
          ela não aconteceu, mude a situação para Desmarcada.
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onBack}>
            Voltar
          </Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <p>
        <strong>Excluir esta sessão?</strong> Não dá para desfazer.{" "}
        {session.slotId && "Só este dia sai da agenda: o horário fixo continua nas outras semanas. "}
        As cobranças não mudam.
      </p>
      <DialogFooter>
        <Button variant="outline" disabled={remove.isPending} onClick={onBack}>
          Voltar
        </Button>
        <Button
          variant="destructive"
          disabled={hasNote === undefined}
          loading={remove.isPending}
          onClick={() => remove.mutate(session, { onSuccess: onDone })}
        >
          Excluir sessão
        </Button>
      </DialogFooter>
    </>
  );
}
