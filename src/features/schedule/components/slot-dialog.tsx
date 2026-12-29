import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { useChangeSlot } from "../hooks/use-schedule-actions";
import { formatSlot } from "../lib/labels";
import { lastDateBefore, nextSlotDate } from "../lib/week";
import type { WeeklySlot } from "../types/schedule.types";
import { ChangeTimeForm } from "./change-time-form";
import { EndSlotForm } from "./end-slot-form";

export type SlotAction = { slot: WeeklySlot; kind: "change" | "end" };

interface SlotDialogProps {
  /** Nula fecha a janela. */
  action: SlotAction | null;
  today: string;
  onClose: () => void;
}

/** Muda ou encerra um horário fixo a partir de um dia. */
export function SlotDialog({ action, today, onClose }: SlotDialogProps) {
  return (
    <Dialog open={!!action} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        {action && (
          <>
            <DialogHeader>
              <DialogTitle>
                {action.kind === "change" ? "Mudar horário fixo" : "Encerrar horário fixo"}
              </DialogTitle>
              <DialogDescription>{formatSlot(action.slot, today)}.</DialogDescription>
            </DialogHeader>
            {action.kind === "change" ? (
              <ChangeSlotForm slot={action.slot} today={today} onClose={onClose} />
            ) : (
              <>
                <p>Depois do dia escolhido, as sessões saem da agenda. As anteriores ficam.</p>
                <EndSlotForm slotId={action.slot.id} lastDate={today} onDone={onClose} onBack={onClose} />
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ChangeSlotForm({ slot, today, onClose }: { slot: WeeklySlot; today: string; onClose: () => void }) {
  const changeSlot = useChangeSlot();

  return (
    <ChangeTimeForm
      isSlot
      date={nextSlotDate(slot, today)}
      startTime={slot.start_time}
      dateLabel="A partir de"
      submitLabel="Mudar horário fixo"
      slotId={slot.id}
      isPending={changeSlot.isPending}
      onSubmit={({ date, startTime }) => {
        const change = { startDate: date, startTime, lastDate: lastDateBefore(date, today) };
        changeSlot.mutate({ id: slot.id, change }, { onSuccess: onClose });
      }}
      onBack={onClose}
    />
  );
}
