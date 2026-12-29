import { useState } from "react";
import { parseISO } from "date-fns";
import { Plus } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { formatLongDay } from "@/shared/utils/date";
import { useNow } from "../hooks/use-now";
import { useCustomerSlots, useSessions } from "../hooks/use-sessions";
import { formatSlot, formatTime } from "../lib/labels";
import { moveDay } from "../lib/week";
import type { ScheduledSession } from "../types/schedule.types";
import { NewSessionDialog, type NewSessionDefaults } from "./new-session-dialog";
import { ScheduleError, ScheduleMessage, ScheduleSkeleton } from "./schedule-message";
import { SessionDialog } from "./session-dialog";
import { SessionStatusText } from "./session-status";
import { SlotDialog, type SlotAction } from "./slot-dialog";

const DAYS_AHEAD = 28;

interface CustomerScheduleTabProps {
  customerId: string;
  canCreate: boolean;
}

export function CustomerScheduleTab({ customerId, canCreate }: CustomerScheduleTabProps) {
  const { today } = useNow();
  const slots = useCustomerSlots(customerId);
  const sessions = useSessions(today, moveDay(today, DAYS_AHEAD), { customerId });
  const [creating, setCreating] = useState<NewSessionDefaults | null>(null);
  const [slotAction, setSlotAction] = useState<SlotAction | null>(null);
  const [opened, setOpened] = useState<ScheduledSession | null>(null);

  return (
    <Card className="gap-0 py-0">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight">Horário fixo</h2>
          {canCreate && (
            <Button
              variant="outline"
              onClick={() => setCreating({ customerId, date: today, repeats: true })}
            >
              <Plus />
              Novo horário fixo
            </Button>
          )}
        </div>
        {slots.error ? (
          <ScheduleError onRetry={() => slots.refetch()} />
        ) : !slots.data ? (
          <ScheduleSkeleton label="Carregando horários" />
        ) : slots.data.length === 0 ? (
          <ScheduleMessage>Nenhum horário fixo.</ScheduleMessage>
        ) : (
          <ul className="divide-y divide-border">
            {slots.data.map((slot) => {
              const label = formatSlot(slot, today);
              return (
                <li
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 sm:px-6"
                >
                  <p className="text-base">{label}</p>
                  {/* O que já tem fim marcado foi trocado ou encerrado. */}
                  {!slot.end_date && (
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        aria-label={`Mudar: ${label}`}
                        onClick={() => setSlotAction({ slot, kind: "change" })}
                      >
                        Mudar
                      </Button>
                      <Button
                        variant="ghost"
                        aria-label={`Encerrar: ${label}`}
                        onClick={() => setSlotAction({ slot, kind: "end" })}
                      >
                        Encerrar
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="border-t border-border">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-6">
          <h2 className="text-xl font-bold tracking-tight">Próximas 4 semanas</h2>
          {canCreate && (
            <Button variant="outline" onClick={() => setCreating({ customerId, date: today })}>
              <Plus />
              Nova sessão
            </Button>
          )}
        </div>
        {sessions.error ? (
          <ScheduleError onRetry={() => sessions.refetch()} />
        ) : !sessions.data ? (
          <ScheduleSkeleton label="Carregando sessões" />
        ) : sessions.data.length === 0 ? (
          <ScheduleMessage>Nenhuma sessão marcada.</ScheduleMessage>
        ) : (
          <ul className="divide-y divide-border">
            {sessions.data.map((session) => (
              <li
                key={session.key}
                className="flex flex-wrap items-center justify-between gap-x-4 px-5 py-2 sm:px-6"
              >
                <button
                  type="button"
                  className="min-h-11 rounded-md text-left text-base underline decoration-border underline-offset-4 outline-none hover:decoration-current focus-visible:ring-3 focus-visible:ring-ring/50"
                  onClick={() => setOpened(session)}
                >
                  {formatLongDay(parseISO(session.date))}, às {formatTime(session.startTime)}
                </button>
                <SessionStatusText status={session.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <SlotDialog action={slotAction} today={today} onClose={() => setSlotAction(null)} />
      <SessionDialog hideCustomerLink session={opened} today={today} onClose={() => setOpened(null)} />
      <NewSessionDialog defaults={creating} onClose={() => setCreating(null)} />
    </Card>
  );
}
