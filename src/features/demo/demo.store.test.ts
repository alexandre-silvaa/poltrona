import { addDays, format, parseISO } from "date-fns";
import { describe, expect, it } from "vitest";
import { createDemoPaymentRepository } from "@/features/payments/repository/payment.demo.repository";
import { overlaps } from "@/features/schedule/lib/day-layout";
import { createDemoScheduleRepository } from "@/features/schedule/repository/schedule.demo.repository";
import { isMinorOn } from "@/shared/utils/age";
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

describe.each(["2026-12-28", "2028-02-29"])("cadastros da demonstração em %s", (today) => {
  const { customers } = createDemoStore(today);

  it("só o menor de idade tem responsável", () => {
    const minors = customers.filter(({ birthDate }) => birthDate && isMinorOn(birthDate, today));
    expect(minors.map(({ name }) => name)).toEqual(["Téo Almeida"]);
    expect(customers.filter(({ guardian }) => guardian)).toEqual(minors);
  });

  it("não têm CPF: um número válido poderia ser de alguém", () => {
    expect(customers.every(({ cpf, guardian }) => !cpf && !guardian?.cpf)).toBe(true);
  });
});

describe.each(["2026-12-28", "2026-12-29", "2027-01-02", "2027-02-28"])("agenda da demonstração em %s", (today) => {
  const store = createDemoStore(today);
  const repository = createDemoScheduleRepository(store, () => today);
  const daysFrom = (amount: number) => format(addDays(parseISO(today), amount), "yyyy-MM-dd");

  it("sempre tem sessão hoje, uma semana cheia e histórico marcado", async () => {
    expect((await repository.listBetween(today, today)).length).toBeGreaterThan(0);
    expect((await repository.listBetween(daysFrom(-6), today)).length).toBeGreaterThanOrEqual(8);

    const past = await repository.listBetween(daysFrom(-28), daysFrom(-1));
    const statuses = new Set(past.map(({ status }) => status));
    expect(statuses).toEqual(new Set(["DONE", "MISSED", "CANCELED"]));
  });

  it("não põe dois pacientes na mesma hora", async () => {
    const sessions = await repository.listBetween(daysFrom(-28), daysFrom(28));
    const taken = sessions.filter(({ status }) => status !== "CANCELED");
    for (const session of taken) {
      const clash = taken.filter(
        (other) => other.date === session.date && overlaps(other.startTime, session.startTime),
      );
      expect(clash, `${session.date} ${session.startTime}`).toHaveLength(1);
    }
  });

  it("paciente inativo não tem horário marcado", async () => {
    const inactive = store.customers.find((customer) => !customer.is_active)!;
    expect(await repository.listBetween(today, daysFrom(28), inactive.id)).toEqual([]);
  });
});

describe("evoluções da demonstração", () => {
  const { appointments, notes, noteVersions } = createDemoStore("2026-12-28");

  it("a mesma pessoa não repete o texto da semana anterior", () => {
    const lastText = new Map<string, string>();
    const newestFirst = [...appointments].sort((a, b) => b.session_date.localeCompare(a.session_date));
    for (const { id, customer_id } of newestFirst) {
      const note = notes.find(({ appointmentId }) => appointmentId === id);
      if (!note) continue;
      const text = JSON.stringify(note.content);
      expect(text).not.toBe(lastText.get(customer_id));
      lastText.set(customer_id, text);
    }
  });

  it("uma foi corrigida e guarda o texto anterior", () => {
    expect(noteVersions).toHaveLength(1);
    const corrected = notes.find(({ appointmentId }) => appointmentId === noteVersions[0]!.appointmentId)!;
    expect(corrected.version).toBe(2);
    const plain = (value: unknown) => JSON.stringify(value).match(/"text":"([^"]*)"/)![1]!;
    expect(plain(corrected.content).startsWith(plain(noteVersions[0]!.content))).toBe(true);
  });
});
