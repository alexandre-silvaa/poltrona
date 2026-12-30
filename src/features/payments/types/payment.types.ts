import type { Tables } from "@/shared/@types/database.types";
import type { PaymentMethod } from "@/shared/types/domain.enums";

/** O que só existe aberto no navegador. No banco, vai cifrado em `sealed`. */
export type PaymentContent = {
  notes: string | null;
  /** Número do recibo já emitido para esta cobrança. */
  receiptNumber?: number;
};

export type ReceiptNumber = { paymentId: string; number: number };

export type PaymentRow = Omit<Tables<"payments">, "sealed"> &
  PaymentContent & {
    /** A observação não abriu. Editar apagaria o que está guardado, então fica bloqueado. */
    unreadable?: boolean;
  };

/**
 * Status exibido na interface. OVERDUE não existe no banco:
 * é derivado de PENDING + vencimento anterior a hoje.
 */
export type PaymentDisplayStatus = "PENDING" | "OVERDUE" | "PAID" | "CANCELED";

export type Payment = PaymentRow & {
  customer: { id: string; name: string } | null;
  displayStatus: PaymentDisplayStatus;
};

export type PaymentFilters = {
  search?: string;
  customerId?: string;
  status?: PaymentDisplayStatus | "all";
  /** YYYY-MM-DD, inclusivo. */
  dueFrom?: string;
  /** YYYY-MM-DD, inclusivo. */
  dueTo?: string;
};

export type SavePaymentDTO = {
  customerId: string;
  billingPlanId: string | null;
  amount: number;
  /** YYYY-MM-DD */
  dueDate: string;
  method: PaymentMethod | null;
  notes: string | null;
};

export type MarkAsPaidDTO = {
  /** YYYY-MM-DD */
  paidOn: string;
  method: PaymentMethod;
};

export type PaymentSummary = {
  receivedTotal: number;
  receivedCount: number;
  pendingTotal: number;
  pendingCount: number;
  overdueTotal: number;
  overdueCount: number;
};
