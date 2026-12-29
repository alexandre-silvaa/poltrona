import type { CustomerContent } from "@/features/customers/types/customer.types";
import type { PaymentContent } from "@/features/payments/types/payment.types";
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

export type BackupCustomer = Pick<Tables<"customers">, (typeof CUSTOMER_COLUMNS)[number]> & {
  /** Nulo se o registro não abriu na hora da cópia. */
  content: CustomerContent | null;
};
export type BackupPlan = Pick<Tables<"billing_plans">, (typeof PLAN_COLUMNS)[number]>;
export type BackupPayment = Pick<Tables<"payments">, (typeof PAYMENT_COLUMNS)[number]> & {
  content: PaymentContent | null;
  /** Havia uma observação, mas ela não abriu na hora da cópia. */
  unreadable?: boolean;
};

/** Tudo o que a conta tem, já aberto. Só existe na memória e dentro do arquivo cifrado. */
export type BackupContent = {
  customers: BackupCustomer[];
  plans: BackupPlan[];
  payments: BackupPayment[];
};

const idsOf = (rows: { id: string }[]) => new Set(rows.map(({ id }) => id));

/** Sem repetição e sem ligação solta. Falha se outro aparelho gravou durante a leitura. */
export function isConsistent({ customers, plans, payments }: BackupContent): boolean {
  const customerIds = idsOf(customers);
  const planIds = idsOf(plans);
  return (
    customerIds.size === customers.length &&
    planIds.size === plans.length &&
    idsOf(payments).size === payments.length &&
    plans.every((plan) => customerIds.has(plan.customer_id)) &&
    payments.every(
      ({ customer_id, billing_plan_id }) =>
        customerIds.has(customer_id) && (billing_plan_id === null || planIds.has(billing_plan_id)),
    )
  );
}

export const countUnreadable = ({ customers, payments }: BackupContent): number =>
  customers.filter(({ content }) => content === null).length +
  payments.filter(({ unreadable }) => unreadable).length;

/** Os ids são trocados porque os antigos podem ainda existir, na conta de onde a cópia saiu. */
export function withNewIds({ customers, plans, payments }: BackupContent): BackupContent {
  const newIds = new Map(
    [...customers, ...plans, ...payments].map(({ id }) => [id, crypto.randomUUID() as string]),
  );
  const next = (id: string) => newIds.get(id)!;
  return {
    customers: customers.map((row) => ({ ...row, id: next(row.id) })),
    plans: plans.map((row) => ({ ...row, id: next(row.id), customer_id: next(row.customer_id) })),
    payments: payments.map((row) => ({
      ...row,
      id: next(row.id),
      customer_id: next(row.customer_id),
      billing_plan_id: row.billing_plan_id && next(row.billing_plan_id),
    })),
  };
}
