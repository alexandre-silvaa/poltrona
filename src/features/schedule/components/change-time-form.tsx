import { yupResolver } from "@hookform/resolvers/yup";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/shared/components/ui/button";
import { DialogFooter } from "@/shared/components/ui/dialog";
import { changeTimeSchema, type ChangeTimeFormData } from "../schemas/schedule.schema";
import { ConflictNote, DateField, TimeField } from "./time-fields";

interface ChangeTimeFormProps {
  date: string;
  startTime: string;
  dateLabel: string;
  submitLabel: string;
  /** Pergunta se as próximas do horário fixo também mudam. */
  canChangeAll?: boolean;
  /** O horário fixo inteiro muda, sem perguntar. */
  isSlot?: boolean;
  sessionKey?: string;
  slotId?: string;
  isPending: boolean;
  onSubmit: (data: ChangeTimeFormData) => void;
  onBack: () => void;
}

export function ChangeTimeForm({
  date,
  startTime,
  dateLabel,
  submitLabel,
  canChangeAll = false,
  isSlot = false,
  sessionKey,
  slotId,
  isPending,
  onSubmit,
  onBack,
}: ChangeTimeFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ChangeTimeFormData>({
    resolver: yupResolver(changeTimeSchema),
    defaultValues: { date, startTime, isForAll: isSlot },
  });
  const values = useWatch({ control });
  const isForAll = !!values.isForAll;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <DateField
          id="change-date"
          label={dateLabel}
          disabled={isPending}
          error={errors.date?.message}
          field={register("date")}
        />
        <TimeField
          id="change-time"
          label="Começa às"
          disabled={isPending}
          error={errors.startTime?.message}
          field={register("startTime")}
        />
      </div>

      {canChangeAll && (
        <label className="flex min-h-11 items-center gap-2.5 text-base">
          <input
            type="checkbox"
            className="size-5 accent-primary"
            disabled={isPending}
            {...register("isForAll")}
          />
          Mudar também as próximas semanas
        </label>
      )}

      <ConflictNote
        date={values.date ?? ""}
        startTime={values.startTime ?? ""}
        repeats={isForAll}
        ignoreKey={sessionKey}
        ignoreSlotId={isForAll ? slotId : undefined}
      />

      <DialogFooter>
        <Button type="button" variant="outline" disabled={isPending} onClick={onBack}>
          Voltar
        </Button>
        <Button type="submit" loading={isPending}>
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
