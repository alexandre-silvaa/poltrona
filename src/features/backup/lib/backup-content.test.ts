import { describe, expect, it } from "vitest";
import { countUnreadable, isConsistent, withNewIds, type BackupContent } from "./backup-content";

const customer = (id: string) => ({
  id,
  is_active: true,
  created_at: "2026-07-01T12:00:00Z",
  content: { name: `Paciente ${id}`, email: null, phone: null, notes: null },
});
const plan = (id: string, customer_id: string) => ({
  id,
  customer_id,
  type: "PACKAGE",
  amount: 100,
  amount_mode: "TOTAL",
  occurrences_per_month: 4,
  start_date: "2026-07-10",
  end_date: null,
  is_active: true,
  created_at: "2026-07-01T12:00:00Z",
});
const payment = (id: string, customer_id: string, billing_plan_id: string | null) => ({
  id,
  customer_id,
  billing_plan_id,
  amount: 100,
  due_date: "2026-07-10",
  paid_at: null,
  status: "PENDING",
  payment_method: null,
  reference_month: null,
  sequence: null,
  created_at: "2026-07-01T12:00:00Z",
  content: null,
});

const content: BackupContent = {
  customers: [customer("a"), customer("b")],
  plans: [plan("pa", "a"), plan("pb", "b")],
  payments: [payment("1", "a", "pa"), payment("2", "b", null)],
};

describe("conferência da cópia", () => {
  it("aceita uma cópia inteira e uma conta vazia", () => {
    expect(isConsistent(content)).toBe(true);
    expect(isConsistent({ customers: [], plans: [], payments: [] })).toBe(true);
  });

  it.each<[string, Partial<BackupContent>]>([
    ["paciente repetido", { customers: [customer("a"), customer("b"), customer("a")] }],
    ["cobrança repetida", { payments: [payment("1", "a", null), payment("1", "a", null)] }],
    ["plano sem paciente", { plans: [plan("pa", "a"), plan("pb", "x")] }],
    ["cobrança sem paciente", { payments: [payment("1", "x", null)] }],
    ["cobrança sem o plano", { payments: [payment("1", "a", "x")] }],
  ])("percebe %s", (_, change) => {
    expect(isConsistent({ ...content, ...change })).toBe(false);
  });

  it("conta o que não abriu", () => {
    expect(countUnreadable(content)).toBe(0);
    expect(
      countUnreadable({
        ...content,
        customers: [{ ...customer("a"), content: null }, customer("b")],
        payments: [{ ...payment("1", "a", null), unreadable: true }],
      }),
    ).toBe(2);
  });
});

describe("ids novos ao restaurar", () => {
  it("troca todos e mantém as ligações", () => {
    const next = withNewIds(content);
    const text = JSON.stringify(next);
    expect(isConsistent(next)).toBe(true);
    for (const { id } of [...content.customers, ...content.plans, ...content.payments]) {
      expect(text).not.toContain(`"id":"${id}"`);
      expect(text).not.toContain(`_id":"${id}"`);
    }
    expect(next.payments[0]!.customer_id).toBe(next.customers[0]!.id);
    expect(next.payments[0]!.billing_plan_id).toBe(next.plans[0]!.id);
    expect(next.payments[1]!.billing_plan_id).toBeNull();
    expect(next.customers[0]!.content).toEqual(content.customers[0]!.content);
  });
});
