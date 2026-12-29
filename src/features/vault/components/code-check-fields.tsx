import type { UseFormReturn } from "react-hook-form";
import { AuthField } from "@/features/auth/components/auth-field";
import type { CodeCheckFormData } from "../schemas/vault.schema";

interface CodeCheckFieldsProps {
  form: UseFormReturn<CodeCheckFormData>;
  positions: [number, number];
  disabled?: boolean;
}

export function CodeCheckFields({ form, positions, disabled }: CodeCheckFieldsProps) {
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {(["first", "second"] as const).map((name, index) => (
        <AuthField
          key={name}
          id={`code-${name}`}
          label={`Parte ${positions[index]! + 1}`}
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={8}
          disabled={disabled}
          error={errors[name]?.message}
          {...register(name)}
        />
      ))}
    </div>
  );
}
