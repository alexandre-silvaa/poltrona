import { describe, expect, it } from "vitest";
import { formatSessionCount, formatSlot, formatTime, formatTimeRange, formatWeek, toWeekday } from "./labels";

describe("textos da agenda", () => {
  it.each([
    ["09:00", "9h", "9h às 10h"],
    ["14:30", "14h30", "14h30 às 15h30"],
    ["23:00", "23h", "23h às 24h"],
  ])("%s", (time, label, range) => {
    expect(formatTime(time)).toBe(label);
    expect(formatTimeRange(time)).toBe(range);
  });

  it.each([
    ["2026-12-14", "14 a 20 de dezembro"],
    ["2026-11-30", "30 de novembro a 6 de dezembro"],
    ["2026-12-28", "28 de dezembro de 2026 a 3 de janeiro de 2027"],
    ["2027-01-04", "4 a 10 de janeiro de 2027"],
  ])("semana de %s", (monday, expected) => {
    expect(formatWeek(monday, new Date(2026, 11, 29))).toBe(expected);
  });

  it("dia da semana, sem o -feira", () => {
    expect(toWeekday("2026-12-29")).toBe("terça");
    expect(toWeekday("2027-01-02")).toBe("sábado");
  });
});

describe("horário fixo por extenso", () => {
  const today = "2026-12-29";
  const slot = { id: "s", customer_id: "c", start_time: "14:00", start_date: "2026-12-01", end_date: null };

  it.each([
    ["valendo", {}, "Toda terça, das 14h às 15h"],
    ["no fim de semana", { start_date: "2026-12-05" }, "Todo sábado, das 14h às 15h"],
    ["ainda por começar", { start_date: "2027-01-05" }, "Toda terça, das 14h às 15h, a partir de 05/01/2027"],
    ["com fim marcado", { end_date: "2026-12-30" }, "Toda terça, das 14h às 15h, até 30/12"],
  ])("%s", (_, change, expected) => {
    expect(formatSlot({ ...slot, ...change }, today)).toBe(expected);
  });
});

describe("quantidade de sessões", () => {
  it.each([
    [0, "nenhuma sessão"],
    [1, "1 sessão"],
    [12, "12 sessões"],
  ])("%i", (count, expected) => {
    expect(formatSessionCount(count)).toBe(expected);
  });
});
