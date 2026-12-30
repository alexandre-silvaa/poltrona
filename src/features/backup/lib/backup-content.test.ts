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
const slot = (id: string, customer_id: string) => ({
  id,
  customer_id,
  start_time: "14:00:00",
  start_date: "2026-07-07",
  end_date: null,
  created_at: "2026-07-01T12:00:00Z",
});
const appointment = (id: string, customer_id: string, weekly_slot_id: string | null) => ({
  id,
  customer_id,
  weekly_slot_id,
  slot_date: weekly_slot_id && "2026-07-14",
  session_date: "2026-07-14",
  start_time: "14:00:00",
  status: "DONE",
  created_at: "2026-07-01T12:00:00Z",
});

const profile = {
  name: "Clara Exemplo",
  document: null,
  practice: "PSYCHOANALYSIS" as const,
  psychologyTitle: null,
  crp: null,
  isCrpActive: false,
  otherTitle: null,
  otherRegistration: null,
  serviceName: "Sessão de psicanálise",
};

const content: BackupContent = {
  customers: [customer("a"), customer("b")],
  plans: [plan("pa", "a"), plan("pb", "b")],
  payments: [payment("1", "a", "pa"), payment("2", "b", null)],
  slots: [slot("sa", "a")],
  appointments: [appointment("x1", "a", "sa"), appointment("x2", "b", null)],
  profile: { content: profile },
};
const empty: BackupContent = {
  customers: [],
  plans: [],
  payments: [],
  slots: [],
  appointments: [],
  profile: null,
};

describe("conferência da cópia", () => {
  it("aceita uma cópia inteira e uma conta vazia", () => {
    expect(isConsistent(content)).toBe(true);
    expect(isConsistent(empty)).toBe(true);
  });

  it.each<[string, Partial<BackupContent>]>([
    ["paciente repetido", { customers: [customer("a"), customer("b"), customer("a")] }],
    ["cobrança repetida", { payments: [payment("1", "a", null), payment("1", "a", null)] }],
    ["plano sem paciente", { plans: [plan("pa", "a"), plan("pb", "x")] }],
    ["cobrança sem paciente", { payments: [payment("1", "x", null)] }],
    ["cobrança sem o plano", { payments: [payment("1", "a", "x")] }],
    ["horário fixo repetido", { slots: [slot("sa", "a"), slot("sa", "a")] }],
    ["horário fixo sem paciente", { slots: [slot("sa", "x")] }],
    ["sessão repetida", { appointments: [appointment("x1", "a", null), appointment("x1", "a", null)] }],
    ["sessão sem paciente", { appointments: [appointment("x1", "x", null)] }],
    ["sessão sem o horário fixo", { appointments: [appointment("x1", "a", "x")] }],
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
        profile: { content: null },
      }),
    ).toBe(3);
    expect(countUnreadable(empty)).toBe(0);
  });
});

describe("ids novos ao restaurar", () => {
  it("troca todos e mantém as ligações", () => {
    const next = withNewIds(content);
    const text = JSON.stringify(next);
    expect(isConsistent(next)).toBe(true);
    const { customers, plans, payments, slots, appointments } = content;
    for (const { id } of [...customers, ...plans, ...payments, ...slots, ...appointments]) {
      expect(text).not.toContain(`"id":"${id}"`);
      expect(text).not.toContain(`_id":"${id}"`);
    }
    expect(next.payments[0]!.customer_id).toBe(next.customers[0]!.id);
    expect(next.payments[0]!.billing_plan_id).toBe(next.plans[0]!.id);
    expect(next.payments[1]!.billing_plan_id).toBeNull();
    expect(next.slots[0]!.customer_id).toBe(next.customers[0]!.id);
    expect(next.appointments[0]!.weekly_slot_id).toBe(next.slots[0]!.id);
    expect(next.appointments[1]!.weekly_slot_id).toBeNull();
    expect(next.customers[0]!.content).toEqual(content.customers[0]!.content);
    expect(next.profile).toEqual({ content: profile });
  });
});
