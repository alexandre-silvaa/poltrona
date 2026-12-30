import { describe, expect, it } from "vitest";
import type { Appointment, WeeklySlot } from "../types/schedule.types";
import { dayBefore, isDay, lastDateBefore, nextSlotDate, sessionsBetween, weekOf } from "./week";

// 29/12/2026 é uma terça.
const slot = (change: Partial<WeeklySlot> = {}): WeeklySlot => ({
  id: "s1",
  customer_id: "marina",
  start_time: "14:00",
  start_date: "2026-12-01",
  end_date: null,
  ...change,
});
const appointment = (change: Partial<Appointment> = {}): Appointment => ({
  id: "a1",
  customer_id: "marina",
  weekly_slot_id: "s1",
  slot_date: "2026-12-29",
  session_date: "2026-12-29",
  start_time: "14:00",
  status: "DONE",
  ...change,
});

type Input = Partial<Parameters<typeof sessionsBetween>[0]>;
const inWeek = (input: Input) =>
  sessionsBetween({ slots: [], appointments: [], from: "2026-12-28", to: "2027-01-03", ...input });
const summary = (input: Input) =>
  inWeek(input).map(({ date, startTime, status }) => `${date} ${startTime} ${status}`);

describe("semana de um dia", () => {
  it.each([
    ["2026-12-28", "2026-12-28", "2027-01-03"],
    ["2026-12-31", "2026-12-28", "2027-01-03"],
    ["2027-01-03", "2026-12-28", "2027-01-03"],
    ["2028-02-29", "2028-02-28", "2028-03-05"],
  ])("%s vai de segunda a domingo", (day, monday, sunday) => {
    const week = weekOf(day);
    expect(week).toHaveLength(7);
    expect([week[0], week[6]]).toEqual([monday, sunday]);
  });

  it("passa por 29 de fevereiro", () => {
    expect(weekOf("2028-02-28").slice(0, 3)).toEqual(["2028-02-28", "2028-02-29", "2028-03-01"]);
  });
});

describe("sessão excluída", () => {
  it("some só no dia dela, mesmo que tenha sido movida", () => {
    const input = { slots: [slot()], from: "2026-12-28", to: "2027-01-10" };
    for (const session_date of ["2026-12-29", "2026-12-31"]) {
      expect(summary({ ...input, appointments: [appointment({ status: "DELETED", session_date })] })).toEqual([
        "2027-01-05 14:00 SCHEDULED",
      ]);
    }
  });
});

describe("horário fixo", () => {
  it("cai no mesmo dia da semana em que começou", () => {
    expect(summary({ slots: [slot()] })).toEqual(["2026-12-29 14:00 SCHEDULED"]);
  });

  it("aparece uma vez por semana em um período maior", () => {
    const dates = sessionsBetween({ slots: [slot()], appointments: [], from: "2026-12-14", to: "2027-01-12" });
    expect(dates.map(({ date }) => date)).toEqual(["2026-12-15", "2026-12-22", "2026-12-29", "2027-01-05", "2027-01-12"]);
  });

  it.each<[string, Partial<WeeklySlot>, number]>([
    ["começa neste dia", { start_date: "2026-12-29" }, 1],
    ["só começa na outra semana", { start_date: "2027-01-05" }, 0],
    ["termina neste dia", { end_date: "2026-12-29" }, 1],
    ["terminou na véspera", { end_date: "2026-12-28" }, 0],
    ["foi encerrado antes de começar", { start_date: "2026-12-29", end_date: "2026-12-28" }, 0],
  ])("%s", (_, change, expected) => {
    expect(inWeek({ slots: [slot(change)] })).toHaveLength(expected);
  });

  it("mudou no meio: o passado fica e o futuro segue o novo", () => {
    const slots = [
      slot({ end_date: "2026-12-28" }),
      slot({ id: "s2", start_date: "2026-12-31", start_time: "09:30" }),
    ];
    const dates = sessionsBetween({ slots, appointments: [], from: "2026-12-21", to: "2027-01-10" });
    expect(dates.map(({ date, startTime }) => `${date} ${startTime}`)).toEqual([
      "2026-12-22 14:00",
      "2026-12-31 09:30",
      "2027-01-07 09:30",
    ]);
  });
});

describe("sessão fora da regra", () => {
  it("a marcada substitui a do horário fixo, com a mesma chave", () => {
    const [before] = inWeek({ slots: [slot()] });
    const after = inWeek({ slots: [slot()], appointments: [appointment()] });
    expect(after).toEqual([
      {
        key: before!.key,
        customerId: "marina",
        date: "2026-12-29",
        startTime: "14:00",
        status: "DONE",
        slotId: "s1",
        slotDate: "2026-12-29",
        appointmentId: "a1",
      },
    ]);
  });

  it("a movida sai de uma semana e entra na outra, sem repetir", () => {
    const input = { slots: [slot()], appointments: [appointment({ status: "SCHEDULED", session_date: "2027-01-06" })] };
    expect(inWeek(input)).toEqual([]);
    const next = sessionsBetween({ ...input, from: "2027-01-04", to: "2027-01-10" });
    expect(next.map(({ date }) => date)).toEqual(["2027-01-05", "2027-01-06"]);
    expect(new Set(next.map(({ key }) => key)).size).toBe(2);
  });

  it("a avulsa aparece sem horário fixo", () => {
    const single = appointment({ weekly_slot_id: null, slot_date: null, status: "SCHEDULED" });
    expect(inWeek({ appointments: [single] })).toMatchObject([{ slotId: null, slotDate: null, appointmentId: "a1" }]);
  });

  it("a desmarcada continua visível", () => {
    expect(summary({ slots: [slot()], appointments: [appointment({ status: "CANCELED" })] })).toEqual([
      "2026-12-29 14:00 CANCELED",
    ]);
  });

  it.each([
    ["SCHEDULED", 0],
    ["CANCELED", 0],
    ["DONE", 1],
    ["MISSED", 1],
  ])("%s depois do fim do horário fixo: só fica o que já aconteceu", (status, expected) => {
    const slots = [slot({ end_date: "2026-12-28" })];
    expect(inWeek({ slots, appointments: [appointment({ status })] })).toHaveLength(expected);
  });
});

it("sai em ordem de dia e hora", () => {
  const slots = [
    slot({ id: "s3", start_date: "2026-12-04", start_time: "08:00" }),
    slot({ id: "s2", start_time: "15:30" }),
    slot(),
  ];
  expect(summary({ slots })).toEqual([
    "2026-12-29 14:00 SCHEDULED",
    "2026-12-29 15:30 SCHEDULED",
    "2027-01-01 08:00 SCHEDULED",
  ]);
});

describe("trocar de horário fixo", () => {
  it.each([
    ["para depois, na mesma semana", ["2027-01-05", "2027-01-07"], "2027-01-04"],
    ["para antes: a semana não pode ficar com as duas", ["2027-01-05", "2027-01-04"], "2027-01-03"],
    ["na virada do ano", ["2027-01-01"], "2026-12-31"],
  ])("o antigo vale até a véspera, %s", (_, days, expected) => {
    expect(dayBefore(...days)).toBe(expected);
  });
});

describe("mudar o horário fixo a partir de um dia", () => {
  // 2027-01-05 é uma terça.
  it.each([
    ["a semana do novo começo não fica com as duas", "2027-01-07", "2026-12-30", "2027-01-03"],
    ["as semanas até lá continuam", "2027-01-28", "2027-01-04", "2027-01-24"],
    ["o que já passou nesta semana fica", "2027-01-08", "2027-01-07", "2027-01-07"],
    ["o de hoje fica", "2027-01-07", "2027-01-05", "2027-01-05"],
    ["começando hoje, o novo toma o lugar do antigo", "2027-01-05", "2027-01-05", "2027-01-04"],
  ])("%s", (_, startDate, today, expected) => {
    expect(lastDateBefore(startDate, today)).toBe(expected);
  });
});

describe("próxima vez de um horário fixo", () => {
  it.each([
    ["no meio da semana", "2026-12-01", "2026-12-30", "2027-01-05"],
    ["no próprio dia, a da outra semana", "2026-12-01", "2026-12-29", "2027-01-05"],
    ["antes de começar, a primeira", "2027-02-02", "2026-12-29", "2027-02-02"],
  ])("%s", (_, start_date, today, expected) => {
    expect(nextSlotDate({ start_date }, today)).toBe(expected);
  });
});

describe("data digitada", () => {
  it.each([
    ["2026-12-29", true],
    ["2028-02-29", true],
    ["2027-02-29", false],
    ["2026-13-01", false],
    ["0002-01-05", false],
    ["29/12/2026", false],
    ["", false],
  ])("%s", (value, expected) => {
    expect(isDay(value)).toBe(expected);
  });
});
