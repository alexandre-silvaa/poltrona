import type { FormEventHandler } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Button } from "@/shared/components/ui/button";
import { AuthField } from "../../components/auth-field";
import type { RequestCodeFormData } from "../schemas/password-reset.schema";

interface RequestCodeFormProps {
  form: UseFormReturn<RequestCodeFormData>;
  isPending: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
}

export function RequestCodeForm({ form, isPending, onSubmit }: RequestCodeFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <AuthField
        id="email"
        label="E-mail"
        type="email"
        autoComplete="email"
        disabled={isPending}
        error={form.formState.errors.email?.message}
        {...form.register("email")}
      />
      <Button type="submit" className="h-11 w-full text-base" loading={isPending}>
        {isPending ? "Enviando…" : "Enviar código"}
      </Button>
    </form>
  );
}
