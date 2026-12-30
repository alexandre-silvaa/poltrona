import type { ComponentProps, ReactNode } from "react";
import { AuthField } from "@/features/auth/components/auth-field";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/shared/components/ui/native-select";
import { PRACTICE_LABELS } from "../constants/practice.labels";
import { useProfileForm } from "../hooks/use-profile-form";
import { toProfile } from "../lib/form-values";
import { PRACTICES, type Practice, type ProfessionalProfile } from "../types/profile.types";
import { LogoField } from "./logo-field";
import { SignaturePreview } from "./signature-preview";

interface ProfileFormProps {
  profile: ProfessionalProfile | null;
  /** Nome do cadastro da conta, para começar. */
  accountName: string;
}

export function ProfileForm({ profile, accountName }: ProfileFormProps) {
  const { form, suggestServiceName, isSaving, onSubmit } = useProfileForm(profile, accountName);
  const {
    register,
    watch,
    formState: { errors },
  } = form;
  const values = watch();
  const hasActiveCrp = values.crpStatus === "ACTIVE";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <Card className="gap-0 py-0">
        {/* Sem isto, o navegador guardaria o documento e o ofereceria em outros formulários. */}
        <form onSubmit={onSubmit} autoComplete="off" noValidate>
          <Section title="Quem atende">
            <AuthField
              id="profile-name"
              label="Nome completo"
              autoComplete="off"
              disabled={isSaving}
              error={errors.name?.message}
              {...register("name")}
            />
            <AuthField
              id="profile-document"
              label="CPF ou CNPJ"
              hint="Opcional."
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={isSaving}
              error={errors.document?.message}
              {...register("document")}
            />
          </Section>

          <Section title="Atuação">
            <SelectField
              id="profile-practice"
              label="Como você atende"
              disabled={isSaving}
              error={errors.practice?.message}
              {...register("practice", {
                onChange: (event: { target: { value: Practice } }) => suggestServiceName(event.target.value),
              })}
            >
              {PRACTICES.map((practice) => (
                <NativeSelectOption key={practice} value={practice}>
                  {PRACTICE_LABELS[practice]}
                </NativeSelectOption>
              ))}
            </SelectField>

            {values.practice === "PSYCHOANALYSIS" && (
              <AuthField
                id="profile-psychoanalysis-registration"
                label="Registro profissional"
                hint="Opcional. Sai como você escrever."
                autoComplete="off"
                disabled={isSaving}
                error={errors.psychoanalysisRegistration?.message}
                {...register("psychoanalysisRegistration")}
              />
            )}

            {values.practice === "PSYCHOLOGY" && (
              <SelectField
                id="profile-crp-status"
                label="Situação do CRP"
                disabled={isSaving}
                error={errors.crpStatus?.message}
                {...register("crpStatus")}
              >
                <NativeSelectOption value="ACTIVE">Ativo</NativeSelectOption>
                <NativeSelectOption value="INACTIVE">Inativo</NativeSelectOption>
              </SelectField>
            )}

            {values.practice === "PSYCHOLOGY" && hasActiveCrp && (
              <>
                <SelectField
                  id="profile-psychology-title"
                  label="Como você assina"
                  disabled={isSaving}
                  error={errors.psychologyTitle?.message}
                  {...register("psychologyTitle")}
                >
                  <NativeSelectOption value="">Escolha</NativeSelectOption>
                  <NativeSelectOption value="Psicóloga">Psicóloga</NativeSelectOption>
                  <NativeSelectOption value="Psicólogo">Psicólogo</NativeSelectOption>
                </SelectField>
                <AuthField
                  id="profile-crp"
                  label="Número do CRP"
                  hint="Com a região, como em 06/12345."
                  autoComplete="off"
                  disabled={isSaving}
                  error={errors.crp?.message}
                  {...register("crp")}
                />
              </>
            )}

            {values.practice === "OTHER" && (
              <>
                <AuthField
                  id="profile-other-title"
                  label="Como você assina"
                  hint="Seu título, como em Terapeuta ocupacional."
                  autoComplete="off"
                  disabled={isSaving}
                  error={errors.otherTitle?.message}
                  {...register("otherTitle")}
                />
                <AuthField
                  id="profile-other-registration"
                  label="Registro profissional"
                  hint="Opcional. Sai como você escrever."
                  autoComplete="off"
                  disabled={isSaving}
                  error={errors.otherRegistration?.message}
                  {...register("otherRegistration")}
                />
              </>
            )}
          </Section>

          <Section title="Recibo">
            <AuthField
              id="profile-service-name"
              label="Nome do atendimento"
              autoComplete="off"
              disabled={isSaving}
              error={errors.serviceName?.message}
              {...register("serviceName")}
            />
            <AuthField
              id="profile-city"
              label="Cidade e estado"
              hint="Opcional. Como em Campinas/SP."
              autoComplete="off"
              disabled={isSaving}
              error={errors.city?.message}
              {...register("city")}
            />
            <LogoField
              logo={values.logo ?? ""}
              disabled={isSaving}
              onChange={(logo) => form.setValue("logo", logo, { shouldDirty: true })}
            />
          </Section>

          <div className="px-5 py-4 sm:px-6">
            <Button type="submit" loading={isSaving}>
              Salvar perfil
            </Button>
          </div>
        </form>
      </Card>

      <SignaturePreview profile={toProfile(values)} />
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4 border-b border-border px-5 py-5 sm:px-6">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      <div className="grid items-start gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

interface SelectFieldProps extends ComponentProps<typeof NativeSelect> {
  id: string;
  label: string;
  error?: string;
}

function SelectField({ id, label, error, ...props }: SelectFieldProps) {
  const messageId = `${id}-message`;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <NativeSelect
        id={id}
        className="w-full [&>select]:h-11"
        aria-invalid={!!error}
        aria-describedby={error ? messageId : undefined}
        {...props}
      />
      {error && (
        <p id={messageId} className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
