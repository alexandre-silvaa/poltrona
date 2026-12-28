import { getDate, parseISO } from "date-fns";
import { formatCurrency } from "@/shared/utils/currency";
import type { CustomerBillingPlan } from "../types/customer.types";

export const BILLING_TYPE_LABELS: Record<string, string> = {
  PACKAGE: "Pacote",
  SINGLE: "Sessão avulsa",
};

function countSessions(count: number) {
  return `${count} ${count === 1 ? "sessão" : "sessões"}`;
}

/** Ex.: "R$ 440,00 o pacote, 4 sessões" ou "R$ 70,00 / sessão". */
export function describeBillingPlan(plan: CustomerBillingPlan) {
  const amount = formatCurrency(plan.amount);
  const sessions = plan.occurrences_per_month
    ? `, ${countSessions(plan.occurrences_per_month)}`
    : "";

  if (plan.amount_mode === "PER_OCCURRENCE") {
    return `${amount} / sessão${sessions}`;
  }

  if (plan.type === "PACKAGE") {
    return `${amount} o pacote${sessions}`;
  }

  return `${amount} / mês${sessions}`;
}

/** Dia que não existe em todos os meses. */
const LAST_SAFE_DAY = 28;

/** O plano em uma frase. Ex.: "Pacote mensal, 4 sessões, R$ 640,00. Vence todo dia 10." */
export function summarizeBillingPlan(plan: CustomerBillingPlan) {
  const amount = formatCurrency(plan.amount);
  if (plan.type !== "PACKAGE") return `Sessão avulsa, ${amount} cada.`;

  const sessions = plan.occurrences_per_month ? `, ${countSessions(plan.occurrences_per_month)}` : "";
  const price = plan.amount_mode === "PER_OCCURRENCE" ? ` de ${amount}` : `, ${amount}`;
  const day = getDate(parseISO(plan.start_date));
  const shortMonths = day > LAST_SAFE_DAY ? " ou, em meses mais curtos, no último dia" : "";

  return `Pacote mensal${sessions}${price}. Vence todo dia ${day}${shortMonths}.`;
}
