import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ScheduledSession } from "@/features/schedule/types/schedule.types";
import { Button } from "@/shared/components/ui/button";
import { formatLongDay } from "@/shared/utils/date";

interface ReceiptSessionsProps {
  month: string;
  onMoveMonth: (step: number) => void;
  sessions: ScheduledSession[];
  isLoading: boolean;
  hasError: boolean;
  isSelected: (key: string) => boolean;
  onToggle: (session: ScheduledSession) => void;
}

export function ReceiptSessions({
  month,
  onMoveMonth,
  sessions,
  isLoading,
  hasError,
  isSelected,
  onToggle,
}: ReceiptSessionsProps) {
  const message = isLoading
    ? "Carregando sessões..."
    : hasError
      ? "Não foi possível carregar as sessões."
      : sessions.length === 0 && "Nenhuma sessão neste mês.";

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-sm font-medium">Sessões pagas</legend>
      <div className="rounded-md border border-border">
        <div className="flex items-center justify-between border-b border-border px-1 py-1">
          <Button type="button" variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => onMoveMonth(-1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <p aria-live="polite" className="text-base font-medium">
            {format(parseISO(month), "MMMM 'de' yyyy", { locale: ptBR })}
          </p>
          <Button type="button" variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => onMoveMonth(1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="px-3 py-1">
          {message ? (
            <p className="py-2.5 text-base text-muted-foreground">{message}</p>
          ) : (
            sessions.map((session) => (
              <label key={session.key} className="flex min-h-11 items-center gap-2.5 text-base">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={isSelected(session.key)}
                  onChange={() => onToggle(session)}
                />
                {formatLongDay(parseISO(session.date))}, {session.startTime}
              </label>
            ))
          )}
        </div>
      </div>
    </fieldset>
  );
}
