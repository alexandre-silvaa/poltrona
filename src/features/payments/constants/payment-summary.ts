import type { PaymentSummary } from "../types/payment.types";

/** Parte de cada situação no total, em porcentagem. `null` quando não há valor nenhum. */
export function summaryShares(summary: PaymentSummary) {
  const { receivedTotal, pendingTotal, overdueTotal } = summary;
  const total = receivedTotal + pendingTotal + overdueTotal;
  if (total === 0) return null;

  return {
    received: (receivedTotal / total) * 100,
    pending: (pendingTotal / total) * 100,
    overdue: (overdueTotal / total) * 100,
  };
}
