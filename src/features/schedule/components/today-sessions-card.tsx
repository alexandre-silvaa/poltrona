import { useState } from "react";
import { parseISO } from "date-fns";
import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { cn } from "@/shared/lib/utils";
import { SessionStatus } from "@/shared/types/domain.enums";
import { formatLongDay } from "@/shared/utils/date";
import { useNow } from "../hooks/use-now";
import { useSaveSession } from "../hooks/use-schedule-actions";
import { useSessions } from "../hooks/use-sessions";
import { isHappening, toMinutes } from "../lib/day-layout";
import { formatTime } from "../lib/labels";
import { moveDay } from "../lib/week";
import type { ScheduledSession } from "../types/schedule.types";
import { ScheduleError, ScheduleMessage, ScheduleSkeleton } from "./schedule-message";
import { SessionDialog } from "./session-dialog";
import { SessionStatusText } from "./session-status";

/** Até onde procurar a próxima sessão quando o dia está livre. */
const DAYS_AHEAD = 28;

export function TodaySessionsCard() {
  const { today, minutes } = useNow();
  const { data, error, refetch } = useSessions(today, moveDay(today, DAYS_AHEAD));
  const [opened, setOpened] = useState<ScheduledSession | null>(null);

  const sessions = data?.filter(({ date }) => date === today);
  const next = data?.find(({ date, status }) => date > today && status === SessionStatus.SCHEDULED);

  return (
    <Card className="gap-0 py-0">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-6">
        <h2 className="text-xl font-bold tracking-tight">Sessões de hoje</h2>
        <Button variant="ghost" nativeButton={false} render={<Link to="/schedule" />}>
          Ver a semana
        </Button>
      </div>

      {error ? (
        <ScheduleError onRetry={() => refetch()} />
      ) : !sessions ? (
        <ScheduleSkeleton label="Carregando sessões" />
      ) : sessions.length === 0 ? (
        <ScheduleMessage>
          Nenhuma sessão hoje.
          {next &&
            ` A próxima é ${next.customerName}: ${formatLongDay(parseISO(next.date)).toLowerCase()}, às ${formatTime(next.startTime)}.`}
        </ScheduleMessage>
      ) : (
        <ol className="group/day px-5 py-2 sm:px-6">
          {sessions.map((session) => (
            <TimelineItem key={session.key} session={session} minutes={minutes} onOpen={setOpened} />
          ))}
        </ol>
      )}

      <SessionDialog session={opened} today={today} onClose={() => setOpened(null)} />
    </Card>
  );
}

interface TimelineItemProps {
  session: ScheduledSession;
  /** Minutos do dia, agora. */
  minutes: number;
  onOpen: (session: ScheduledSession) => void;
}

function TimelineItem({ session, minutes, onOpen }: TimelineItemProps) {
  const saveSession = useSaveSession();
  const { customerName, startTime, status } = session;
  const isNow = isHappening(session, minutes);
  const canConfirm = status === SessionStatus.SCHEDULED && minutes >= toMinutes(startTime);

  return (
    <li className="group/item flex gap-3">
      <span className="w-12 shrink-0 pt-4 text-right text-base leading-6 font-semibold tabular-nums">
        {formatTime(startTime)}
      </span>
      <span aria-hidden className="relative w-3 shrink-0">
        <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-border group-first/item:top-7 group-last/item:bottom-auto group-last/item:h-7 group-only/item:hidden" />
        <span
          className={cn(
            "absolute top-5.5 left-0 size-3 rounded-full border-2",
            isNow ? "border-now bg-now" : "border-input bg-card",
          )}
        />
      </span>
      <div className="flex min-h-14 min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
        <button
          type="button"
          className="min-h-11 min-w-0 flex-1 basis-40 rounded-md text-left text-base font-semibold wrap-anywhere underline decoration-border underline-offset-4 outline-none hover:decoration-current focus-visible:ring-3 focus-visible:ring-ring/50"
          onClick={() => onOpen(session)}
        >
          {customerName}
        </button>
        {isNow && (
          <span className="rounded-md bg-highlight px-2 py-0.5 font-semibold text-highlight-foreground">
            Agora
          </span>
        )}
        {canConfirm ? (
          <Button
            variant="outline"
            loading={saveSession.isPending}
            aria-label={`Aconteceu: ${customerName}, ${formatTime(startTime)}`}
            onClick={() => saveSession.mutate({ session, change: { status: SessionStatus.DONE } })}
          >
            <Check />
            Aconteceu
          </Button>
        ) : (
          <SessionStatusText status={status} />
        )}
      </div>
    </li>
  );
}
