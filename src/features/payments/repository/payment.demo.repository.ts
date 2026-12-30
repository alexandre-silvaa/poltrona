import { addDays, endOfMonth, format, getDate, parseISO } from "date-fns";
import type { DemoStore } from "@/features/demo/demo.store";
import { AmountMode, BillingPlanType, PaymentStatus } from "@/shared/types/domain.enums";
import { paginate } from "@/shared/utils/paginate";
import { matchesSearch } from "@/shared/utils/search";
import { getPaymentDisplayStatus, todayISODate } from "../constants/payment.labels";
import type { Payment, PaymentRow, SavePaymentDTO } from "../types/payment.types";
import type { PaymentRepository } from "./payment.repository";

type Plan = DemoStore["plans"][number];

const toISODate = (date: Date) => format(date, "yyyy-MM-dd");

/** Mesmo formato do banco: meio-dia local, para o fuso não trocar o dia. */
export const toPaidAt = (date: string) => new Date(`${date}T12:00:00`).toISOString();

/**
 * Cobranças de um plano em um mês. Repete a regra de `generate_plan_payments`;
 * `tests/db/demo-parity.test.ts` garante que as duas dão o mesmo resultado.
 */
export function planPayments(plan: Plan, month: string) {
  if (!plan.is_active || plan.type !== BillingPlanType.PACKAGE) return [];

  const monthStart = `${month.slice(0, 7)}-01`;
  const lastDay = toISODate(endOfMonth(parseISO(monthStart)));
  const startDay = getDate(parseISO(plan.start_date));
  const sameDay = toISODate(addDays(parseISO(monthStart), startDay - 1));
  const dueDate = sameDay < lastDay ? sameDay : lastDay;

  if (dueDate < plan.start_date || (plan.end_date && dueDate > plan.end_date)) return [];

  const sessions =
    plan.amount_mode === AmountMode.PER_OCCURRENCE ? (plan.occurrences_per_month ?? 1) : 1;

  return [
    { due_date: dueDate, amount: plan.amount * sessions, reference_month: monthStart, sequence: 1 },
  ];
}

export function createDemoPaymentRepository(
  store: DemoStore,
  today: () => string = todayISODate,
): PaymentRepository {
  const toPayment = (row: PaymentRow): Payment => {
    const customer = store.customers.find(({ id }) => id === row.customer_id);
    return {
      ...row,
      customer: customer ? { id: customer.id, name: customer.name } : null,
      displayStatus: getPaymentDisplayStatus(row, today()),
    };
  };

  const add = (data: Partial<PaymentRow> & Pick<PaymentRow, "customer_id" | "amount" | "due_date">) => {
    const now = new Date().toISOString();
    const row: PaymentRow = {
      id: crypto.randomUUID(),
      owner_id: store.ownerId,
      billing_plan_id: null,
      notes: null,
      paid_at: null,
      payment_method: null,
      reference_month: null,
      sequence: null,
      status: PaymentStatus.PENDING,
      created_at: now,
      updated_at: now,
      ...data,
    };
    store.payments.push(row);
    return { ...row };
  };

  const change = (id: string, data: Partial<PaymentRow>) => {
    const row = store.payments.find((payment) => payment.id === id);
    if (!row) throw new Error("Cobrança não encontrada.");
    Object.assign(row, data, { updated_at: new Date().toISOString() });
    return { ...row };
  };

  const toRow = (data: SavePaymentDTO) => ({
    customer_id: data.customerId,
    billing_plan_id: data.billingPlanId,
    amount: data.amount,
    due_date: data.dueDate,
    payment_method: data.method,
    notes: data.notes,
  });

  return {
    async list({ page, pageSize, filters }) {
      const found = store.payments
        .map(toPayment)
        .filter(
          (payment) =>
            matchesSearch(filters?.search ?? "", payment.customer?.name) &&
            (!filters?.customerId || payment.customer_id === filters.customerId) &&
            (!filters?.status ||
              filters.status === "all" ||
              payment.displayStatus === filters.status) &&
            (!filters?.dueFrom || payment.due_date >= filters.dueFrom) &&
            (!filters?.dueTo || payment.due_date <= filters.dueTo),
        )
        .sort(
          (a, b) =>
            b.due_date.localeCompare(a.due_date) || b.created_at.localeCompare(a.created_at),
        );

      return paginate(found, { page, pageSize });
    },

    async listOpenByDueDate({ overdue, limit }) {
      const open = store.payments
        .map(toPayment)
        .filter(({ displayStatus }) => displayStatus === (overdue ? "OVERDUE" : "PENDING"))
        .sort((a, b) => a.due_date.localeCompare(b.due_date));

      return { data: open.slice(0, limit), total: open.length };
    },

    async generateForMonth(month, planId) {
      const plans = store.plans.filter((plan) =>
        planId
          ? plan.id === planId
          : store.customers.some(({ id, is_active }) => id === plan.customer_id && is_active),
      );
      let created = 0;

      for (const plan of plans) {
        for (const payment of planPayments(plan, month)) {
          const exists = store.payments.some(
            (current) =>
              current.billing_plan_id === plan.id &&
              current.reference_month === payment.reference_month &&
              current.sequence === payment.sequence,
          );
          if (exists) continue;
          add({ ...payment, customer_id: plan.customer_id, billing_plan_id: plan.id });
          created += 1;
        }
      }

      return created;
    },

    async getSummary({ from, to }) {
      const totals = {
        receivedTotal: 0,
        receivedCount: 0,
        pendingTotal: 0,
        pendingCount: 0,
        overdueTotal: 0,
        overdueCount: 0,
      };

      for (const payment of store.payments) {
        const status = getPaymentDisplayStatus(payment, today());
        const paidOn = payment.paid_at ? toISODate(parseISO(payment.paid_at)) : "";

        if (status === "PAID" && paidOn >= from && paidOn <= to) {
          totals.receivedTotal += payment.amount;
          totals.receivedCount += 1;
        } else if (status === "PENDING") {
          totals.pendingTotal += payment.amount;
          totals.pendingCount += 1;
        } else if (status === "OVERDUE") {
          totals.overdueTotal += payment.amount;
          totals.overdueCount += 1;
        }
      }

      return totals;
    },

    create: async (data) => add(toRow(data)),
    update: async (id, data) => change(id, toRow(data)),
    markAsPaid: async (id, { paidOn, method }) =>
      change(id, {
        status: PaymentStatus.PAID,
        paid_at: toPaidAt(paidOn),
        payment_method: method,
      }),
    listReceiptNumbers: async () =>
      store.payments.flatMap(({ id, receiptNumber }) => (receiptNumber ? [{ paymentId: id, number: receiptNumber }] : [])),
    saveReceiptNumber: async (id, receiptNumber) => change(id, { receiptNumber }),
    cancel: async (id) => change(id, { status: PaymentStatus.CANCELED, paid_at: null }),
    reopen: async (id) => change(id, { status: PaymentStatus.PENDING, paid_at: null }),
  };
}
