import type { StoredCustomerContent } from "@/features/customers/types/customer.types";
import type { PaymentContent } from "@/features/payments/types/payment.types";
import type { StoredProfile } from "@/features/profile/types/profile.types";
import type { NoteContent } from "@/features/session-notes/types/session-note.types";
import type { Tables } from "@/shared/@types/database.types";

export const CUSTOMER_COLUMNS = ["id", "is_active", "created_at"] as const;
export const PLAN_COLUMNS = [
  "id",
  "customer_id",
  "type",
  "amount",
  "amount_mode",
  "occurrences_per_month",
  "start_date",
  "end_date",
  "is_active",
  "created_at",
] as const;
export const PAYMENT_COLUMNS = [
  "id",
  "customer_id",
  "billing_plan_id",
  "amount",
  "due_date",
  "paid_at",
  "status",
  "payment_method",
  "reference_month",
  "sequence",
  "created_at",
] as const;
export const SLOT_COLUMNS = [
  "id",
  "customer_id",
  "start_time",
  "start_date",
  "end_date",
  "created_at",
] as const;
export const APPOINTMENT_COLUMNS = [
  "id",
  "customer_id",
  "weekly_slot_id",
  "slot_date",
  "session_date",
  "start_time",
  "status",
  "created_at",
] as const;

export const NOTE_COLUMNS = ["appointment_id", "version", "finished_at", "saved_at", "created_at"] as const;
export const NOTE_VERSION_COLUMNS = ["appointment_id", "version", "saved_at"] as const;

export const ANAMNESIS_COLUMNS = ["customer_id", "version", "finished_at", "saved_at", "created_at"] as const;

export type BackupCustomer = Pick<Tables<"customers">, (typeof CUSTOMER_COLUMNS)[number]> & {
  /** Nulo se o registro não abriu na hora da cópia. */
  content: StoredCustomerContent | null;
};
export type BackupPlan = Pick<Tables<"billing_plans">, (typeof PLAN_COLUMNS)[number]>;
export type BackupPayment = Pick<Tables<"payments">, (typeof PAYMENT_COLUMNS)[number]> & {
  content: PaymentContent | null;
  /** Havia uma observação, mas ela não abriu na hora da cópia. */
  unreadable?: boolean;
};
export type BackupSlot = Pick<Tables<"weekly_slots">, (typeof SLOT_COLUMNS)[number]>;
export type BackupAppointment = Pick<Tables<"appointments">, (typeof APPOINTMENT_COLUMNS)[number]>;

export type BackupNote = Pick<Tables<"session_notes">, (typeof NOTE_COLUMNS)[number]> & {
  content: NoteContent | null;
};
/** Textos que uma correção substituiu. */
export type BackupNoteVersion = Pick<
  Tables<"session_note_versions">,
  (typeof NOTE_VERSION_COLUMNS)[number]
> & { content: NoteContent | null };

export type BackupAnamnesis = Pick<Tables<"customer_anamneses">, (typeof ANAMNESIS_COLUMNS)[number]> & {
  content: NoteContent | null;
};

/** Tudo o que a conta tem, já aberto. Só existe na memória e dentro do arquivo cifrado. */
export type BackupContent = {
  customers: BackupCustomer[];
  plans: BackupPlan[];
  payments: BackupPayment[];
  slots: BackupSlot[];
  appointments: BackupAppointment[];
  /** Nulo se a conta ainda não tem perfil. */
  profile: StoredProfile | null;
  notes: BackupNote[];
  noteVersions: BackupNoteVersion[];
  anamneses: BackupAnamnesis[];
};

const idsOf = (rows: { id: string }[]) => new Set(rows.map(({ id }) => id));
const hasNoRepeats = (keys: string[]) => new Set(keys).size === keys.length;

/** Sem repetição e sem ligação solta. Falha se outro aparelho gravou durante a leitura. */
export function isConsistent(content: BackupContent): boolean {
  const { customers, plans, payments, slots, appointments, notes, noteVersions, anamneses } = content;
  const appointmentIds = idsOf(appointments);
  const noted = notes.map((note) => note.appointment_id);
  const customerIds = idsOf(customers);
  const planIds = idsOf(plans);
  const slotIds = idsOf(slots);
  return (
    [customers, plans, payments, slots, appointments].every((rows) => idsOf(rows).size === rows.length) &&
    [...plans, ...payments, ...slots, ...appointments].every((row) => customerIds.has(row.customer_id)) &&
    payments.every((row) => row.billing_plan_id === null || planIds.has(row.billing_plan_id)) &&
    appointments.every((row) => row.weekly_slot_id === null || slotIds.has(row.weekly_slot_id)) &&
    hasNoRepeats(noted) &&
    noted.every((id) => appointmentIds.has(id)) &&
    hasNoRepeats(noteVersions.map((row) => `${row.appointment_id} ${row.version}`)) &&
    noteVersions.every((row) => noted.includes(row.appointment_id)) &&
    hasNoRepeats(anamneses.map((row) => row.customer_id)) &&
    anamneses.every((row) => customerIds.has(row.customer_id))
  );
}

export const countUnreadable = ({
  customers,
  payments,
  profile,
  notes,
  noteVersions,
  anamneses,
}: BackupContent): number =>
  [...customers, ...notes, ...noteVersions, ...anamneses].filter(({ content }) => content === null).length +
  payments.filter(({ unreadable }) => unreadable).length +
  (profile && !profile.content ? 1 : 0);

/** Os ids são trocados porque os antigos podem ainda existir, na conta de onde a cópia saiu. */
export function withNewIds(content: BackupContent): BackupContent {
  const { customers, plans, payments, slots, appointments, profile, notes, noteVersions, anamneses } = content;
  const newIds = new Map(
    [customers, plans, payments, slots, appointments].flatMap((rows) =>
      rows.map(({ id }) => [id, crypto.randomUUID() as string]),
    ),
  );
  const next = (id: string) => newIds.get(id)!;
  const renew = <T extends { id: string; customer_id: string }>(row: T): T => ({
    ...row,
    id: next(row.id),
    customer_id: next(row.customer_id),
  });
  return {
    customers: customers.map((row) => ({ ...row, id: next(row.id) })),
    plans: plans.map(renew),
    payments: payments.map((row) => ({
      ...renew(row),
      billing_plan_id: row.billing_plan_id && next(row.billing_plan_id),
    })),
    slots: slots.map(renew),
    appointments: appointments.map((row) => ({
      ...renew(row),
      weekly_slot_id: row.weekly_slot_id && next(row.weekly_slot_id),
    })),
    profile,
    notes: notes.map((row) => ({ ...row, appointment_id: next(row.appointment_id) })),
    noteVersions: noteVersions.map((row) => ({ ...row, appointment_id: next(row.appointment_id) })),
    anamneses: anamneses.map((row) => ({ ...row, customer_id: next(row.customer_id) })),
  };
}
