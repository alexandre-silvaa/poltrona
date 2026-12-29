import { parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { cn } from "@/shared/lib/utils";
import { formatLongDay } from "@/shared/utils/date";
import { formatSessionCount, toWeekday } from "../lib/labels";

interface DayStripProps {
  days: string[];
  selectedDay: string;
  today: string;
  /** Sessões de cada dia, sem as desmarcadas. */
  counts: Map<string, number>;
}

/** Os sete dias, para escolher um no celular. */
export function DayStrip({ days, selectedDay, today, counts }: DayStripProps) {
  return (
    <nav aria-label="Dias da semana" className="grid grid-cols-7 border-b border-border p-1 lg:hidden">
      {days.map((day) => {
        const isSelected = day === selectedDay;
        const count = counts.get(day) ?? 0;
        return (
          <Link
            key={day}
            to={{ search: `?dia=${day}` }}
            aria-current={isSelected ? "date" : undefined}
            aria-label={`${formatLongDay(parseISO(day))}, ${formatSessionCount(count)}`}
            className={cn(
              "flex min-h-16 min-w-0 flex-col items-center justify-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
              isSelected ? "bg-primary text-primary-foreground" : "hover:bg-muted",
            )}
          >
            <span className={cn("text-xs", !isSelected && "text-muted-foreground")}>
              {toWeekday(day).slice(0, 3)}
            </span>
            <span
              className={cn(
                "text-lg leading-tight font-semibold tabular-nums",
                day === today && "border-b-2 border-now",
              )}
            >
              {Number(day.slice(8))}
            </span>
            <span className={cn("h-4 text-xs", !isSelected && "text-muted-foreground")}>
              {count > 0 && count}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
