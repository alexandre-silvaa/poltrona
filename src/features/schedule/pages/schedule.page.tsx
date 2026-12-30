import { useState } from "react";
import { isWeekend, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { SessionStatus } from "@/shared/types/domain.enums";
import { DayStrip } from "../components/day-strip";
import { NewSessionDialog, type NewSessionDefaults } from "../components/new-session-dialog";
import { ScheduleError } from "../components/schedule-message";
import { SessionDialog } from "../components/session-dialog";
import { WeekGrid } from "../components/week-grid";
import { useNow } from "../hooks/use-now";
import { useSessions } from "../hooks/use-sessions";
import { formatSessionCount, formatWeek } from "../lib/labels";
import { isDay, moveDay, weekOf } from "../lib/week";
import type { ScheduledSession } from "../types/schedule.types";

export function SchedulePage() {
  const [searchParams] = useSearchParams();
  const now = useNow();
  const requested = searchParams.get("dia") ?? "";
  const selectedDay = isDay(requested) ? requested : now.today;
  const week = weekOf(selectedDay);

  const { data, isLoading, error, refetch } = useSessions(week[0]!, week[6]!);
  const [opened, setOpened] = useState<ScheduledSession | null>(null);
  const [creating, setCreating] = useState<NewSessionDefaults | null>(null);
  const [isWeekendOpen, setIsWeekendOpen] = useState(false);

  const sessions = data ?? [];
  const expected = sessions.filter(({ status }) => status !== SessionStatus.CANCELED);
  const counts = new Map(week.map((day) => [day, expected.filter(({ date }) => date === day).length]));

  /** O fim de semana só ocupa espaço quando tem o que mostrar. */
  const isWeekendNeeded = [selectedDay, ...sessions.map(({ date }) => date)].some((day) =>
    isWeekend(parseISO(day)),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl leading-tight font-bold tracking-tight">Agenda</h1>
          <p className="mt-1 min-h-6 text-base text-muted-foreground" aria-live="polite">
            {formatWeek(week[0]!, parseISO(now.today))}
            {data && `, ${formatSessionCount(expected.length)}`}
          </p>
        </div>
        <Button onClick={() => setCreating({ date: selectedDay })}>
          <Plus />
          Nova sessão
        </Button>
      </div>

      <Card className="gap-0 py-0">
        <div className="flex items-center gap-2 border-b border-border px-3 py-2 sm:px-4">
          <WeekLink day={moveDay(selectedDay, -7)} label="Semana anterior" icon={ChevronLeft} />
          <WeekLink day={moveDay(selectedDay, 7)} label="Próxima semana" icon={ChevronRight} />
          <Button variant="outline" nativeButton={false} render={<Link to={{ search: "" }} />}>
            Ir para hoje
          </Button>
          {!isWeekendNeeded && (
            <Button
              variant="ghost"
              className="ml-auto max-lg:hidden"
              onClick={() => setIsWeekendOpen(!isWeekendOpen)}
            >
              {isWeekendOpen ? "Esconder fim de semana" : "Mostrar fim de semana"}
            </Button>
          )}
        </div>

        <DayStrip days={week} selectedDay={selectedDay} today={now.today} counts={counts} />

        {error ? (
          <ScheduleError onRetry={() => refetch()} />
        ) : (
          <WeekGrid
            days={isWeekendNeeded || isWeekendOpen ? week : week.slice(0, 5)}
            selectedDay={selectedDay}
            sessions={sessions}
            now={now}
            isLoading={isLoading}
            onOpenSession={setOpened}
            onPickTime={(date, startTime) => setCreating({ date, startTime })}
          />
        )}
      </Card>

      <SessionDialog session={opened} today={now.today} onClose={() => setOpened(null)} />
      <NewSessionDialog defaults={creating} onClose={() => setCreating(null)} />
    </div>
  );
}

function WeekLink({ day, label, icon: Icon }: { day: string; label: string; icon: typeof ChevronLeft }) {
  return (
    <Button
      variant="outline"
      size="icon"
      nativeButton={false}
      aria-label={label}
      render={<Link to={{ search: `?dia=${day}` }} />}
    >
      <Icon />
    </Button>
  );
}
