import type { Tables } from "@/shared/@types/database.types";
import type { AmountMode, BillingPlanType } from "@/shared/types/domain.enums";

/** Quem responde por um paciente menor de idade. */
export type Guardian = { name: string; cpf: string | null };

type PersonalData = {
  /** AAAA-MM-DD */
  birthDate: string | null;
  /** Só os números. */
  cpf: string | null;
  /** Continua guardado depois dos 18 anos: um recibo antigo sai no nome desta pessoa. */
  guardian: Guardian | null;
};

/** O que só existe aberto no navegador. No banco, vai tudo cifrado em `sealed`. */
export type CustomerContent = PersonalData & {
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
};

/** Como está gravado: os registros anteriores à 0.7.0 não têm os dados pessoais. */
export type StoredCustomerContent = Omit<CustomerContent, keyof PersonalData> & Partial<PersonalData>;

export type Customer = Omit<Tables<"customers">, "sealed"> &
  CustomerContent & {
    /** O conteúdo não abriu. Editar apagaria o que está guardado, então fica bloqueado. */
    unreadable?: boolean;
  };

export type CustomerBillingPlan = Pick<
  Tables<"billing_plans">,
  | "id"
  | "type"
  | "amount"
  | "amount_mode"
  | "occurrences_per_month"
  | "start_date"
  | "is_active"
>;

export type CustomerWithBillingPlan = Customer & {
  /** Plano de cobrança ativo (o mais recente), se houver. */
  billingPlan: CustomerBillingPlan | null;
};

export type CustomerOption = Pick<Customer, "id" | "name"> & {
  billingPlan: CustomerBillingPlan | null;
};

export type CustomerFilters = {
  search?: string;
  isActive?: boolean | "all";
  billingType?: BillingPlanType | "all";
};

export type SaveCustomerDTO = Partial<PersonalData> & {
  name: string;
  email?: string | null;
  phone?: string | null;
  notes?: string | null;
  billingType: BillingPlanType;
  amount: number;
  amountMode: AmountMode;
  occurrencesPerMonth: number | null;
  /** YYYY-MM-DD — início do plano / primeiro vencimento. */
  startDate: string;
};
