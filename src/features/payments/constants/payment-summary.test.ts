import { describe, expect, it } from "vitest";
import type { PaymentSummary } from "../types/payment.types";
import { summaryShares } from "./payment-summary";

const summary = (received: number, pending: number, overdue: number): PaymentSummary => ({
  receivedTotal: received,
  receivedCount: received ? 1 : 0,
  pendingTotal: pending,
  pendingCount: pending ? 1 : 0,
  overdueTotal: overdue,
  overdueCount: overdue ? 1 : 0,
});

describe("summaryShares", () => {
  it("divide o total em porcentagens que somam 100", () => {
    const shares = summaryShares(summary(3240, 1680, 360))!;

    expect(shares.received).toBeCloseTo(61.36, 1);
    expect(shares.pending).toBeCloseTo(31.82, 1);
    expect(shares.overdue).toBeCloseTo(6.82, 1);
    expect(shares.received + shares.pending + shares.overdue).toBeCloseTo(100);
  });

  it("não tem o que dividir quando tudo é zero", () => {
    expect(summaryShares(summary(0, 0, 0))).toBeNull();
  });

  it("dá a barra inteira ao que está em atraso quando só existe isso", () => {
    expect(summaryShares(summary(0, 0, 360))).toEqual({ received: 0, pending: 0, overdue: 100 });
  });
});
