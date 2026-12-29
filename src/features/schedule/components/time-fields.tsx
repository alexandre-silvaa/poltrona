import type { UseFormRegisterReturn } from "react-hook-form";
import { parseISO } from "date-fns";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/shared/components/ui/native-select";
import { SessionStatus } from "@/shared/types/domain.enums";
import { formatShortDay } from "@/shared/utils/date";
import { START_TIMES } from "../constants/session.labels";
import { useSessions } from "../hooks/use-sessions";
import { overlaps } from "../lib/day-layout";
import { formatTime } from "../lib/labels";
import { isDay, moveDay } from "../lib/week";

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="font-medium text-destructive">
      {message}
    </p>
  );
}

interface DateFieldProps {
  id: string;
  label: string;
  disabled: boolean;
  error?: string;
  field: UseFormRegisterReturn;
}

export function DateField({ id, label, disabled, error, field }: DateFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="date"
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error && `${id}-error`}
        {...field}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function TimeField({ id, label, disabled, error, field }: DateFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        className="w-full"
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error && `${id}-error`}
        {...field}
      >
        <NativeSelectOption value="">Escolha</NativeSelectOption>
        {START_TIMES.map((time) => (
          <NativeSelectOption key={time} value={time}>
            {formatTime(time)}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

interface ConflictNoteProps {
  date: string;
  startTime: string;
  /** Confere também as três semanas seguintes. */
  repeats?: boolean;
  /** Sessão ou horário fixo que está sendo mudado: não conta. */
  ignoreKey?: string;
  ignoreSlotId?: string;
}

/** Avisa que outra pessoa já tem a hora. Não impede: pode ser de propósito. */
export function ConflictNote({ date, startTime, repeats, ignoreKey, ignoreSlotId }: ConflictNoteProps) {
  const isReady = isDay(date) && startTime !== "";
  const days = isReady ? (repeats ? [0, 7, 14, 21] : [0]).map((amount) => moveDay(date, amount)) : [];
  const { data } = useSessions(days[0] ?? "", days.at(-1) ?? "", { enabled: isReady });
  const taken =
    isReady &&
    data?.find(
      (session) =>
        session.status !== SessionStatus.CANCELED &&
        session.key !== ignoreKey &&
        (!ignoreSlotId || session.slotId !== ignoreSlotId) &&
        days.includes(session.date) &&
        overlaps(session.startTime, startTime),
    );

  return (
    <div role="status">
      {taken && (
        <p className="rounded-md bg-highlight px-3 py-2 text-highlight-foreground">
          {taken.customerName} já tem sessão às {formatTime(taken.startTime)} em{" "}
          {formatShortDay(parseISO(taken.date))}. Dá para marcar mesmo assim.
        </p>
      )}
    </div>
  );
}
