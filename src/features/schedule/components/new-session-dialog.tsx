import { yupResolver } from "@hookform/resolvers/yup";
import { RotateCw } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { Link } from "react-router-dom";
import { useCustomerOptions } from "@/features/customers/hooks/use-customer-options";
import type { CustomerOption } from "@/features/customers/types/customer.types";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/shared/components/ui/native-select";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useCreateSession } from "../hooks/use-schedule-actions";
import { toWeekday } from "../lib/labels";
import { isDay } from "../lib/week";
import { newSessionSchema, type NewSessionFormData } from "../schemas/schedule.schema";
import { ConflictNote, DateField, FieldError, TimeField } from "./time-fields";

export type NewSessionDefaults = Partial<NewSessionFormData> & { date: string };

interface NewSessionDialogProps {
  /** Nulo fecha a janela. */
  defaults: NewSessionDefaults | null;
  onClose: () => void;
}

export function NewSessionDialog({ defaults, onClose }: NewSessionDialogProps) {
  const { data: options, error, refetch } = useCustomerOptions(!!defaults);

  return (
    <Dialog open={!!defaults} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova sessão</DialogTitle>
          <DialogDescription>Toda sessão dura 1 hora.</DialogDescription>
        </DialogHeader>
        {defaults &&
          (options?.length ? (
            <NewSessionForm defaults={defaults} options={options} onClose={onClose} />
          ) : options ? (
            <div className="space-y-4">
              <p>Nenhum paciente ativo para marcar.</p>
              <Button nativeButton={false} render={<Link to="/customers" />}>
                Ir para Pacientes
              </Button>
            </div>
          ) : error ? (
            <div className="space-y-4">
              <p>Não foi possível carregar os pacientes.</p>
              <Button variant="outline" onClick={() => refetch()}>
                <RotateCw />
                Tentar novamente
              </Button>
            </div>
          ) : (
            <div className="space-y-3" aria-label="Carregando pacientes">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
      </DialogContent>
    </Dialog>
  );
}

interface NewSessionFormProps {
  defaults: NewSessionDefaults;
  options: CustomerOption[];
  onClose: () => void;
}

function NewSessionForm({ defaults, options, onClose }: NewSessionFormProps) {
  const create = useCreateSession();
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<NewSessionFormData>({
    resolver: yupResolver(newSessionSchema),
    defaultValues: { customerId: "", startTime: "", repeats: false, ...defaults },
  });
  const [date, startTime, repeats] = useWatch({ control, name: ["date", "startTime", "repeats"] });

  return (
    <form
      onSubmit={handleSubmit((data) => create.mutate(data, { onSuccess: onClose }))}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-1.5">
        <Label htmlFor="session-customer">Paciente</Label>
        <NativeSelect
          id="session-customer"
          className="w-full"
          disabled={create.isPending}
          aria-invalid={!!errors.customerId}
          aria-describedby={errors.customerId && "session-customer-error"}
          {...register("customerId")}
        >
          <NativeSelectOption value="">Selecione</NativeSelectOption>
          {options.map(({ id, name }) => (
            <NativeSelectOption key={id} value={id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        <FieldError id="session-customer-error" message={errors.customerId?.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <DateField
          id="session-date"
          label={repeats ? "Primeira sessão" : "Dia"}
          disabled={create.isPending}
          error={errors.date?.message}
          field={register("date")}
        />
        <TimeField
          id="session-time"
          label="Começa às"
          disabled={create.isPending}
          error={errors.startTime?.message}
          field={register("startTime")}
        />
      </div>

      <label className="flex min-h-11 items-center gap-2.5 text-base">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          disabled={create.isPending}
          {...register("repeats")}
        />
        {isDay(date) ? `Repetir toda semana (${toWeekday(date)})` : "Repetir toda semana"}
      </label>

      <ConflictNote date={date} startTime={startTime} repeats={repeats} />

      <DialogFooter>
        <Button type="button" variant="outline" disabled={create.isPending} onClick={onClose}>
          Voltar
        </Button>
        <Button type="submit" loading={create.isPending}>
          {repeats ? "Criar horário fixo" : "Marcar sessão"}
        </Button>
      </DialogFooter>
    </form>
  );
}
