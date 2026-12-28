import { describe, expect, it } from "vitest";
import { createDemoPaymentRepository } from "@/features/payments/repository/payment.demo.repository";
import { createDemoStore } from "./demo.store";

describe.each(["2026-12-01", "2026-12-31", "2027-02-28", "2028-02-29"])(
  "demonstração aberta em %s",
  (today) => {
    it("tem algo recebido, a receber e atrasado", async () => {
      const repository = createDemoPaymentRepository(createDemoStore(today), () => today);
      const month = today.slice(0, 7);
      const summary = await repository.getSummary({ from: `${month}-01`, to: `${month}-31` });

      expect(summary.receivedCount).toBeGreaterThan(0);
      expect(summary.pendingCount).toBeGreaterThan(0);
      expect(summary.overdueCount).toBeGreaterThan(0);
    });

    it("não tem pagamento com data no futuro", () => {
      const { payments } = createDemoStore(today);
      const paid = payments.filter((payment) => payment.status === "PAID");
      expect(paid.every((payment) => payment.paid_at!.slice(0, 10) <= today)).toBe(true);
    });
  },
);

describe("pacientes da demonstração", () => {
  const { customers, plans } = createDemoStore("2026-12-28");

  it("são 12, e um deles está inativo", () => {
    expect(customers).toHaveLength(12);
    expect(customers.filter((customer) => !customer.is_active)).toHaveLength(1);
    expect(plans.filter((plan) => plan.type === "SINGLE")).toHaveLength(3);
  });

  it("só usam contatos inventados", () => {
    for (const { email, phone } of customers) {
      if (email) expect(email).toMatch(/@exemplo\.com$/);
      if (phone) expect(phone).toMatch(/^\(11\) 90000-00\d{2}$/);
    }
  });
});
