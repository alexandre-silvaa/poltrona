import { parseISO } from "date-fns";
import { cn } from "@/shared/lib/utils";
import { SessionStatus } from "@/shared/types/domain.enums";
import { formatLongDay } from "@/shared/utils/date";
import { SESSION_STATUS_ICONS } from "../constants/session.icons";
import { SESSION_STATUS_LABELS } from "../constants/session.labels";
import type { Now } from "../hooks/use-now";
import { hoursShown, isHappening, placeSessions, toMinutes, type PlacedSession } from "../lib/day-layout";
import { formatTime, formatTimeRange, toWeekday } from "../lib/labels";
import type { ScheduledSession } from "../types/schedule.types";

/** Altura de uma hora na grade, igual à classe `h-14`. */
const HOUR_REM = 3.5;

const toRem = (minutes: number) => `${(minutes / 60) * HOUR_REM}rem`;

const STATUS_STYLES: Record<SessionStatus, string> = {
  SCHEDULED: "border-primary bg-primary text-primary-foreground hover:bg-primary/85",
  DONE: "border-success/40 bg-success/10 text-foreground hover:bg-success/20",
  MISSED: "border-danger/50 bg-danger/10 text-danger hover:bg-danger/20",
  // Nunca chega à grade.
  DELETED: "",
  CANCELED: "border-dashed border-input bg-card text-muted-foreground line-through hover:bg-muted",
};

interface WeekGridProps {
  /** Dias mostrados no computador. No celular, só o escolhido. */
  days: string[];
  selectedDay: string;
  sessions: ScheduledSession[];
  now: Now;
  isLoading: boolean;
  onOpenSession: (session: ScheduledSession) => void;
  onPickTime: (date: string, startTime: string) => void;
}

export function WeekGrid({ days, selectedDay, sessions, now, isLoading, ...actions }: WeekGridProps) {
  const [first, last] = hoursShown(sessions);
  const hours = Array.from({ length: last - first }, (_, index) => first + index);

  return (
    <div className={cn("flex pb-3 transition-opacity", isLoading && "opacity-60")} aria-busy={isLoading}>
      <div aria-hidden className="w-12 shrink-0 text-right text-muted-foreground tabular-nums sm:w-14">
        <div className="h-3 lg:h-14" />
        {hours.map((hour) => (
          <div key={hour} className="h-14 pr-2">
            <span className="block -translate-y-1/2 leading-none">{hour}h</span>
          </div>
        ))}
      </div>
      {days.map((day) => (
        <DayColumn
          key={day}
          day={day}
          hours={hours}
          sessions={sessions.filter(({ date }) => date === day)}
          now={day === now.today ? now.minutes : null}
          className={day === selectedDay ? undefined : "max-lg:hidden"}
          {...actions}
        />
      ))}
    </div>
  );
}

interface DayColumnProps extends Pick<WeekGridProps, "onOpenSession" | "onPickTime"> {
  day: string;
  hours: number[];
  sessions: ScheduledSession[];
  /** Minutos do dia. Nulo quando não é hoje. */
  now: number | null;
  className?: string;
}

function DayColumn({ day, hours, sessions, now, className, onOpenSession, onPickTime }: DayColumnProps) {
  const start = hours[0]! * 60;
  const isToday = now !== null;
  const isNowShown = isToday && now >= start && now <= start + hours.length * 60;

  return (
    <section
      aria-label={formatLongDay(parseISO(day))}
      className={cn("min-w-0 flex-1 border-border lg:border-l", className)}
    >
      <h2
        className={cn(
          "flex h-14 items-center justify-center gap-1.5 text-base max-lg:sr-only",
          isToday ? "font-bold" : "text-muted-foreground",
        )}
      >
        {toWeekday(day)}
        <span
          className={cn(
            "tabular-nums",
            isToday && "flex size-8 items-center justify-center rounded-full bg-highlight text-highlight-foreground",
          )}
        >
          {Number(day.slice(8))}
        </span>
      </h2>
      <div className="h-3 lg:hidden" />

      <div className="relative">
        {/* Atalho do mouse. No teclado e no leitor de tela, o caminho é o botão "Nova sessão". */}
        {hours.map((hour) => (
          <div
            key={hour}
            aria-hidden
            className="h-14 cursor-pointer border-t border-border hover:bg-muted/60"
            onClick={() => onPickTime(day, `${String(hour).padStart(2, "0")}:00`)}
          />
        ))}

        {sessions.length > 0 ? (
          <ul>
            {placeSessions(sessions).map((placed) => (
              <SessionBlock
                key={placed.session.key}
                {...placed}
                start={start}
                isNow={isToday && isHappening(placed.session, now)}
                onOpen={onOpenSession}
              />
            ))}
          </ul>
        ) : (
          <p className="sr-only">Nenhuma sessão.</p>
        )}

        {isNowShown && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 h-0.5 -translate-y-1/2 bg-now"
            style={{ top: toRem(now - start) }}
          >
            <span className="absolute top-1/2 left-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-now" />
          </div>
        )}
      </div>
    </section>
  );
}

interface SessionBlockProps extends PlacedSession<ScheduledSession> {
  /** Minuto em que a grade começa. */
  start: number;
  isNow: boolean;
  onOpen: (session: ScheduledSession) => void;
}

function SessionBlock({ session, lane, lanes, start, isNow, onOpen }: SessionBlockProps) {
  const { customerName, startTime, status } = session;
  const Icon = SESSION_STATUS_ICONS[status];
  const label = [
    customerName,
    `das ${formatTimeRange(startTime)}`,
    SESSION_STATUS_LABELS[status].toLowerCase(),
    isNow && "agora",
  ];

  return (
    <li
      className="absolute p-0.5"
      style={{
        top: toRem(toMinutes(startTime) - start),
        height: toRem(60),
        left: `${(lane / lanes) * 100}%`,
        width: `${100 / lanes}%`,
      }}
    >
      <button
        type="button"
        aria-label={label.filter(Boolean).join(", ")}
        className={cn(
          "flex size-full flex-col justify-center rounded-md border px-2 text-left leading-tight outline-none focus-visible:ring-3 focus-visible:ring-ring/60",
          STATUS_STYLES[status],
          isNow && "ring-2 ring-now",
        )}
        onClick={() => onOpen(session)}
      >
        <span className="w-full truncate font-semibold">{customerName}</span>
        <span className="flex items-center gap-1 tabular-nums">
          {status !== SessionStatus.SCHEDULED && <Icon className="size-3.5 shrink-0" />}
          {formatTime(startTime)}
        </span>
      </button>
    </li>
  );
}
