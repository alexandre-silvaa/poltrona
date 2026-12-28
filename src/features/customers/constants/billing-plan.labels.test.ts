import { describe, expect, it } from "vitest";
import type { CustomerBillingPlan } from "../types/customer.types";
import { summarizeBillingPlan } from "./billing-plan.labels";

const PLAN = {
  type: "PACKAGE",
  amount: 640,
  amount_mode: "TOTAL",
  occurrences_per_month: 4,
  start_date: "2026-09-10",
} as CustomerBillingPlan;

const summarize = (changes: Partial<CustomerBillingPlan>) =>
  summarizeBillingPlan({ ...PLAN, ...changes }).replaceAll(" ", " ");

describe("summarizeBillingPlan", () => {
  it("resume um pacote de valor fechado", () => {
    expect(summarize({})).toBe("Pacote mensal, 4 sessões, R$ 640,00. Vence todo dia 10.");
  });

  it("resume um pacote cobrado por sessão", () => {
    expect(summarize({ amount: 150, amount_mode: "PER_OCCURRENCE" })).toBe(
      "Pacote mensal, 4 sessões de R$ 150,00. Vence todo dia 10.",
    );
  });

  it("usa o singular com uma sessão", () => {
    expect(summarize({ occurrences_per_month: 1 })).toBe(
      "Pacote mensal, 1 sessão, R$ 640,00. Vence todo dia 10.",
    );
  });

  it("explica o vencimento em meses mais curtos", () => {
    expect(summarize({ start_date: "2026-01-31" })).toBe(
      "Pacote mensal, 4 sessões, R$ 640,00. Vence todo dia 31 ou, em meses mais curtos, no último dia.",
    );
  });

  it("não promete vencimento em sessão avulsa", () => {
    expect(
      summarize({
        type: "SINGLE",
        amount: 200,
        amount_mode: "PER_OCCURRENCE",
        occurrences_per_month: null,
      }),
    ).toBe("Sessão avulsa, R$ 200,00 cada.");
  });
});
