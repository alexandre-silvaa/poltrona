import { useState } from "react";
import { Link } from "react-router-dom";
import { parseISO } from "date-fns";
import { NotebookPen, Trash2 } from "lucide-react";
import { useOpenNote } from "@/features/session-notes/hooks/use-open-note";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { SessionStatus } from "@/shared/types/domain.enums";
import { formatLongDay } from "@/shared/utils/date";
import { SESSION_STATUS_ICONS } from "../constants/session.icons";
import { SESSION_STATUS_LABELS } from "../constants/session.labels";
import { useChangeSlot, useSaveSession } from "../hooks/use-schedule-actions";
import { formatTimeRange, toWeekday } from "../lib/labels";
import { dayBefore } from "../lib/week";
import type { ChangeTimeFormData } from "../schemas/schedule.schema";
import type { ScheduledSession } from "../types/schedule.types";
import { ChangeTimeForm } from "./change-time-form";
import { EndSlotForm } from "./end-slot-form";
import { RemoveSessionStep } from "./remove-session-step";

interface SessionDialogProps {
  /** Nula fecha a janela. */
  session: ScheduledSession | null;
  today: string;
  onClose: () => void;
  /** Na página do próprio paciente, o atalho para ela não faz sentido. */
  hideCustomerLink?: boolean;
}

export function SessionDialog({ session, onClose, ...props }: SessionDialogProps) {
  return (
    <Dialog open={!!session} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        {session && <SessionDetails key={session.key} session={session} onClose={onClose} {...props} />}
      </DialogContent>
    </Dialog>
  );
}

type SessionDetailsProps = SessionDialogProps & { session: ScheduledSession };

function SessionDetails({ session, today, onClose, hideCustomerLink }: SessionDetailsProps) {
  const [step, setStep] = useState<"details" | "time" | "end" | "cancel" | "remove">("details");
  const saveSession = useSaveSession();
  const changeSlot = useChangeSlot();
  const { openNote, isPending: isOpeningNote } = useOpenNote();
  const isPending = saveSession.isPending || changeSlot.isPending || isOpeningNote;

  const { slotId, slotDate, date, startTime, status } = session;
  const weekday = slotDate && toWeekday(slotDate);
  /** Uma sessão já movida, ou que passou, não serve de referência para as próximas. */
  const canChangeSlot = slotDate === date && date >= today;
  const canWriteNote = date <= today && status !== SessionStatus.CANCELED;
  const back = () => setStep("details");

  const changeStatus = (next: SessionStatus) =>
    saveSession.mutate({ session, change: { status: next } }, { onSuccess: onClose });

  const chooseStatus = (next: SessionStatus) => {
    if (next === status) onClose();
    else if (next === SessionStatus.CANCELED) setStep("cancel");
    else changeStatus(next);
  };

  const changeTime = ({ isForAll, ...next }: ChangeTimeFormData) => {
    if (isForAll && slotId && slotDate) {
      const change = { startDate: next.date, startTime: next.startTime, lastDate: dayBefore(slotDate, next.date) };
      changeSlot.mutate({ id: slotId, change }, { onSuccess: onClose });
      return;
    }
    // Dar outro horário a uma sessão desmarcada é marcar de novo.
    const change = status === SessionStatus.CANCELED ? { ...next, status: SessionStatus.SCHEDULED } : next;
    saveSession.mutate({ session, change }, { onSuccess: onClose });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-8 text-lg leading-snug font-bold wrap-anywhere">
          {session.customerName}
        </DialogTitle>
        <DialogDescription className="text-base">
          {formatLongDay(parseISO(date))}, das {formatTimeRange(startTime)}.{" "}
          {slotId ? `Horário fixo de ${weekday}.` : "Sessão avulsa."}
        </DialogDescription>
      </DialogHeader>

      {step === "details" && (
        <div className="space-y-5">
          <fieldset className="space-y-2">
            <legend className="mb-2 font-medium">Situação</legend>
            <div className="grid grid-cols-2 gap-2">
              {statusOptions(session, today).map((option) => {
                const Icon = SESSION_STATUS_ICONS[option];
                const isCurrent = option === status;
                return (
                  <Button
                    key={option}
                    variant={isCurrent ? "default" : "outline"}
                    className="min-h-11 justify-start px-3 text-base"
                    aria-pressed={isCurrent}
                    disabled={isPending}
                    onClick={() => chooseStatus(option)}
                  >
                    <Icon aria-hidden />
                    {SESSION_STATUS_LABELS[option]}
                  </Button>
                );
              })}
            </div>
          </fieldset>

          {canWriteNote && (
            <div className="space-y-2 border-t border-border pt-4">
              <Button
                variant="outline"
                className="min-h-11 w-full text-base"
                loading={isOpeningNote}
                disabled={isPending}
                onClick={() => openNote(session)}
              >
                <NotebookPen aria-hidden />
                Evolução da sessão
              </Button>
              {status === SessionStatus.SCHEDULED && (
                <p className="text-muted-foreground">Abrir a evolução marca que a sessão aconteceu.</p>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2 border-t border-border pt-4">
            <Button variant="outline" disabled={isPending} onClick={() => setStep("time")}>
              Mudar horário
            </Button>
            {canChangeSlot && (
              <Button variant="outline" disabled={isPending} onClick={() => setStep("end")}>
                Encerrar horário fixo
              </Button>
            )}
            <Button variant="destructive" disabled={isPending} onClick={() => setStep("remove")}>
              <Trash2 aria-hidden />
              Excluir sessão
            </Button>
            {!hideCustomerLink && (
              <Button
                variant="ghost"
                nativeButton={false}
                render={<Link to={`/customers/${session.customerId}`} />}
              >
                Ver paciente
              </Button>
            )}
          </div>
        </div>
      )}

      {step === "time" && (
        <ChangeTimeForm
          date={date}
          startTime={startTime}
          dateLabel="Novo dia"
          submitLabel="Mudar horário"
          canChangeAll={canChangeSlot}
          sessionKey={session.key}
          slotId={slotId ?? undefined}
          isPending={isPending}
          onSubmit={changeTime}
          onBack={back}
        />
      )}

      {step === "cancel" && (
        <>
          <p>
            <strong>Desmarcar esta sessão?</strong> Ela continua na agenda como desmarcada, e dá para
            marcar de novo.
          </p>
          <DialogFooter>
            <Button variant="outline" disabled={isPending} onClick={back}>
              Voltar
            </Button>
            <Button
              variant="destructive"
              loading={isPending}
              onClick={() => changeStatus(SessionStatus.CANCELED)}
            >
              Desmarcar
            </Button>
          </DialogFooter>
        </>
      )}

      {step === "remove" && <RemoveSessionStep session={session} onDone={onClose} onBack={back} />}

      {step === "end" && slotId && slotDate && (
        <>
          <p>
            Depois do dia escolhido, as sessões deste horário fixo saem da agenda. As anteriores ficam.
          </p>
          <EndSlotForm slotId={slotId} lastDate={dayBefore(slotDate)} onDone={onClose} onBack={back} />
        </>
      )}
    </>
  );
}

/** O que ainda não chegou não pode ter acontecido. */
function statusOptions({ date, status }: ScheduledSession, today: string): SessionStatus[] {
  const options: SessionStatus[] =
    date > today
      ? [SessionStatus.SCHEDULED, SessionStatus.CANCELED]
      : [SessionStatus.SCHEDULED, SessionStatus.DONE, SessionStatus.MISSED, SessionStatus.CANCELED];
  return options.includes(status) ? options : [...options, status];
}
