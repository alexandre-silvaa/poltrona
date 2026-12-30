import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { Button } from "@/shared/components/ui/button";
import { DialogFooter } from "@/shared/components/ui/dialog";
import { useEndSlot } from "../hooks/use-schedule-actions";
import { endSlotSchema, type EndSlotFormData } from "../schemas/schedule.schema";
import { DateField } from "./time-fields";

interface EndSlotFormProps {
  slotId: string;
  lastDate: string;
  onDone: () => void;
  onBack: () => void;
}

export function EndSlotForm({ slotId, lastDate, onDone, onBack }: EndSlotFormProps) {
  const endSlot = useEndSlot();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EndSlotFormData>({ resolver: yupResolver(endSlotSchema), defaultValues: { lastDate } });

  return (
    <form
      onSubmit={handleSubmit((data) => endSlot.mutate({ id: slotId, ...data }, { onSuccess: onDone }))}
      className="space-y-4"
      noValidate
    >
      <DateField
        id="slot-last-date"
        label="Vale até"
        disabled={endSlot.isPending}
        error={errors.lastDate?.message}
        field={register("lastDate")}
      />
      <DialogFooter>
        <Button type="button" variant="outline" disabled={endSlot.isPending} onClick={onBack}>
          Voltar
        </Button>
        <Button type="submit" variant="destructive" loading={endSlot.isPending}>
          Encerrar horário fixo
        </Button>
      </DialogFooter>
    </form>
  );
}
