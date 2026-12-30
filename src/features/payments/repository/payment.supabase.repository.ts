import type { SupabaseClient } from "@supabase/supabase-js";
import { openCustomerContent } from "@/features/customers/repository/customer.content";
import type { Database, Tables } from "@/shared/@types/database.types";
import type { PaginatedResponse, PaginationParams } from "@/shared/@types/pagination.types";
import { fetchAll } from "@/shared/infrastructure/supabase/fetch-all";
import { PaymentStatus } from "@/shared/types/domain.enums";
import { paginate } from "@/shared/utils/paginate";
import { matchesSearch } from "@/shared/utils/search";
import type { VaultSession } from "@/shared/vault/vault-session";
import { getPaymentDisplayStatus, todayISODate } from "../constants/payment.labels";
import type {
  MarkAsPaidDTO,
  Payment,
  PaymentContent,
  PaymentFilters,
  PaymentRow,
  PaymentSummary,
  ReceiptNumber,
  SavePaymentDTO,
} from "../types/payment.types";

type SealedPaymentRow = Tables<"payments">;
type SealedPayment = SealedPaymentRow & { customer: { id: string; sealed: string } | null };

const PAYMENT_SELECT = "*, customer:customers(id, sealed)";
/** Os ids vão no endereço da consulta, que tem tamanho máximo. */
const MAX_CUSTOMERS_IN_SEARCH = 150;

/** Data escolhida pelo usuário → timestamptz ao meio-dia local, evitando troca de dia por fuso. */
function toPaidAtTimestamp(date: string) {
  return new Date(`${date}T12:00:00`).toISOString();
}

/** Cobranças no Supabase: a observação é cifrada aqui antes de sair e aberta aqui ao voltar. */
export function createSupabasePaymentRepository(client: SupabaseClient<Database>, vault: VaultSession) {
  async function toPaymentRow({ sealed, ...row }: SealedPaymentRow): Promise<PaymentRow> {
    if (sealed === null) return { ...row, notes: null };
    const content = await vault.tryUnseal<PaymentContent>("payments", row.id, sealed);
    return content ? { ...row, ...content } : { ...row, notes: null, unreadable: true };
  }

  async function toPayments(rows: SealedPayment[], today: string): Promise<Payment[]> {
    return Promise.all(
      rows.map(async ({ customer, ...row }) => {
        const [payment, content] = await Promise.all([
          toPaymentRow(row),
          customer && openCustomerContent(vault, customer),
        ]);
        return {
          ...payment,
          customer: customer && content ? { id: customer.id, name: content.name } : null,
          displayStatus: getPaymentDisplayStatus(row, today),
        };
      }),
    );
  }

  async function sealNotes(id: string, notes: string | null): Promise<string | null> {
    return notes ? vault.seal("payments", id, { notes } satisfies PaymentContent) : null;
  }

  /** Junta com o que já está guardado. Falha se não abrir, para não apagar o original. */
  async function resealContent(id: string, change: Partial<PaymentContent>): Promise<string | null> {
    const { data, error } = await client.from("payments").select("sealed").eq("id", id).single();
    if (error) throw error;
    const stored = data.sealed ? await vault.unseal<PaymentContent>("payments", id, data.sealed) : { notes: null };
    const content: PaymentContent = { ...stored, ...change };
    return Object.values(content).some((value) => value !== null) ? vault.seal("payments", id, content) : null;
  }

  /** O servidor não conhece os nomes: a busca vira uma lista de pacientes. */
  async function findCustomerIds(search: string): Promise<string[]> {
    const rows = await fetchAll((from, to) =>
      client
        .from("customers")
        .select("id, sealed", { count: "exact" })
        .order("id")
        .range(from, to),
    );
    const customers = await Promise.all(
      rows.map(async (row) => ({ id: row.id, name: (await openCustomerContent(vault, row)).name })),
    );
    return customers.filter(({ name }) => matchesSearch(search, name)).map(({ id }) => id);
  }

  return {
    async list(
      params: PaginationParams<PaymentFilters>,
    ): Promise<PaginatedResponse<Payment>> {
      const { page, pageSize, filters } = params;
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;
      const today = todayISODate();
      let query = client.from("payments").select(PAYMENT_SELECT, { count: "exact" });

      if (filters?.search?.trim()) {
        const ids = await findCustomerIds(filters.search);
        if (ids.length === 0) return paginate([], { page, pageSize });
        if (ids.length > MAX_CUSTOMERS_IN_SEARCH) {
          throw new Error("Muitos pacientes têm esse trecho no nome. Escreva mais letras.");
        }
        query = query.in("customer_id", ids);
      }

      if (filters?.customerId) {
        query = query.eq("customer_id", filters.customerId);
      }

      switch (filters?.status) {
        case "PAID":
          query = query.eq("status", PaymentStatus.PAID);
          break;
        case "CANCELED":
          query = query.eq("status", PaymentStatus.CANCELED);
          break;
        case "PENDING":
          query = query.eq("status", PaymentStatus.PENDING).gte("due_date", today);
          break;
        case "OVERDUE":
          query = query.eq("status", PaymentStatus.PENDING).lt("due_date", today);
          break;
      }

      if (filters?.dueFrom) {
        query = query.gte("due_date", filters.dueFrom);
      }

      if (filters?.dueTo) {
        query = query.lte("due_date", filters.dueTo);
      }

      const { data, count, error } = await query
        .order("due_date", { ascending: false })
        .order("created_at", { ascending: false })
        .range(from, to);

      if (error) {
        throw error;
      }

      const total = count ?? 0;

      return {
        data: await toPayments(data ?? [], today),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.ceil(total / pageSize),
        },
      };
    },

    /**
     * Cobranças pendentes ordenadas pelo vencimento mais próximo.
     * `overdue: true` → já vencidas; `false` → a vencer (a partir de hoje).
     */
    async listOpenByDueDate({
      overdue,
      limit,
    }: {
      overdue: boolean;
      limit: number;
    }): Promise<{ data: Payment[]; total: number }> {
      const today = todayISODate();
      const base = client
        .from("payments")
        .select(PAYMENT_SELECT, { count: "exact" })
        .eq("status", PaymentStatus.PENDING);

      const { data, count, error } = await (overdue
        ? base.lt("due_date", today)
        : base.gte("due_date", today))
        .order("due_date", { ascending: true })
        .limit(limit);

      if (error) {
        throw error;
      }

      return {
        data: await toPayments(data ?? [], today),
        total: count ?? 0,
      };
    },

    /**
     * Gera as cobranças do mês a partir dos planos ativos (regra no banco:
     * `generate_month_payments` / `generate_plan_payments`). Idempotente:
     * retorna apenas a quantidade de cobranças novas.
     */
    async generateForMonth(month: string, planId?: string): Promise<number> {
      const { data, error } = planId
        ? await client.rpc("generate_plan_payments", { p_plan_id: planId, p_month: month })
        : await client.rpc("generate_month_payments", { p_month: month });

      if (error) {
        throw error;
      }

      return data;
    },

    async getSummary(range: { from: string; to: string }): Promise<PaymentSummary> {
      const { data, error } = await client
        .rpc("get_payment_summary", {
          p_today: todayISODate(),
          p_from: range.from,
          p_to: range.to,
        })
        .single();

      if (error) {
        throw error;
      }

      return {
        receivedTotal: Number(data.received_total),
        receivedCount: Number(data.received_count),
        pendingTotal: Number(data.pending_total),
        pendingCount: Number(data.pending_count),
        overdueTotal: Number(data.overdue_total),
        overdueCount: Number(data.overdue_count),
      };
    },

    async create(data: SavePaymentDTO): Promise<PaymentRow> {
      // A cifra é amarrada ao id, então ele nasce aqui, e não no banco.
      const id = crypto.randomUUID();

      const { data: payment, error } = await client
        .from("payments")
        .insert({
          id,
          owner_id: vault.ownerId(),
          customer_id: data.customerId,
          billing_plan_id: data.billingPlanId,
          amount: data.amount,
          due_date: data.dueDate,
          payment_method: data.method,
          sealed: await sealNotes(id, data.notes),
          status: PaymentStatus.PENDING,
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      return toPaymentRow(payment);
    },

    async update(id: string, data: SavePaymentDTO): Promise<PaymentRow> {
      const { data: payment, error } = await client
        .from("payments")
        .update({
          customer_id: data.customerId,
          billing_plan_id: data.billingPlanId,
          amount: data.amount,
          due_date: data.dueDate,
          payment_method: data.method,
          sealed: await resealContent(id, { notes: data.notes }),
        })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return toPaymentRow(payment);
    },

    async markAsPaid(id: string, data: MarkAsPaidDTO): Promise<PaymentRow> {
      const { data: payment, error } = await client
        .from("payments")
        .update({
          status: PaymentStatus.PAID,
          paid_at: toPaidAtTimestamp(data.paidOn),
          payment_method: data.method,
        })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return toPaymentRow(payment);
    },

    /** Os números de recibo já usados. Só existem abertos aqui: o servidor não os conhece. */
    async listReceiptNumbers(): Promise<ReceiptNumber[]> {
      const rows = await fetchAll((from, to) =>
        client
          .from("payments")
          .select("id, sealed", { count: "exact" })
          .not("sealed", "is", null)
          .order("id")
          .range(from, to),
      );
      const numbers = await Promise.all(
        rows.map(async ({ id, sealed }) => {
          const content = sealed && (await vault.tryUnseal<PaymentContent>("payments", id, sealed));
          return content && content.receiptNumber ? [{ paymentId: id, number: content.receiptNumber }] : [];
        }),
      );
      return numbers.flat();
    },

    async saveReceiptNumber(id: string, receiptNumber: number): Promise<PaymentRow> {
      const { data: payment, error } = await client
        .from("payments")
        .update({ sealed: await resealContent(id, { receiptNumber }) })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return toPaymentRow(payment);
    },

    /** Cancelamento lógico: pagamentos não são excluídos (histórico financeiro). */
    async cancel(id: string): Promise<PaymentRow> {
      const { data: payment, error } = await client
        .from("payments")
        .update({ status: PaymentStatus.CANCELED, paid_at: null })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return toPaymentRow(payment);
    },

    /** Volta para pendente (desfaz pagamento ou cancelamento). */
    async reopen(id: string): Promise<PaymentRow> {
      const { data: payment, error } = await client
        .from("payments")
        .update({ status: PaymentStatus.PENDING, paid_at: null })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return toPaymentRow(payment);
    },
  };
}
