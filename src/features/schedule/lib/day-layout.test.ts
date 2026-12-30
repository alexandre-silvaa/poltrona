import { describe, expect, it } from "vitest";
import { isHappening, hoursShown, overlaps, placeSessions } from "./day-layout";

const at = (key: string, startTime: string) => ({ key, startTime });
const lanes = (...sessions: ReturnType<typeof at>[]) =>
  placeSessions(sessions).map(({ session, lane, lanes }) => `${session.key} ${lane + 1}/${lanes}`);

describe("sessões de um dia lado a lado", () => {
  it("quem não divide horário ocupa a largura toda", () => {
    expect(lanes(at("a", "09:00"), at("b", "10:00"))).toEqual(["a 1/1", "b 1/1"]);
  });

  it("quem divide fica ao lado, mesmo por meia hora", () => {
    expect(lanes(at("a", "09:00"), at("b", "09:00"), at("c", "14:00"))).toEqual(["a 1/2", "b 2/2", "c 1/1"]);
    expect(lanes(at("a", "09:00"), at("b", "09:30"))).toEqual(["a 1/2", "b 2/2"]);
  });

  it("em cadeia, reaproveita a coluna que vagou", () => {
    expect(lanes(at("a", "09:00"), at("b", "09:30"), at("c", "10:00"))).toEqual(["a 1/2", "b 2/2", "c 1/2"]);
  });
});

describe("mesma hora", () => {
  it.each([
    ["14:00", "14:00", true],
    ["14:00", "14:30", true],
    ["14:30", "14:00", true],
    ["14:00", "15:00", false],
    ["15:00", "14:00", false],
  ])("%s e %s", (a, b, expected) => {
    expect(overlaps(a, b)).toBe(expected);
  });
});

describe("horas mostradas", () => {
  it.each<[string, string[], [number, number]]>([
    ["semana vazia", [], [8, 20]],
    ["dentro do horário", ["09:00", "19:00"], [8, 20]],
    ["mais cedo", ["06:30"], [6, 20]],
    ["termina depois das 20h", ["19:30"], [8, 21]],
    ["última do dia", ["23:00"], [8, 24]],
  ])("%s", (_, times, expected) => {
    expect(hoursShown(times.map((time) => at(time, time)))).toEqual(expected);
  });
});

describe("sessão acontecendo agora", () => {
  const session = { startTime: "14:30", status: "SCHEDULED" } as const;

  it.each([
    [14 * 60 + 29, false],
    [14 * 60 + 30, true],
    [15 * 60 + 29, true],
    [15 * 60 + 30, false],
  ])("aos %i minutos do dia: %s", (minutes, expected) => {
    expect(isHappening(session, minutes)).toBe(expected);
  });

  it("não vale para a desmarcada", () => {
    expect(isHappening({ ...session, status: "CANCELED" }, 15 * 60)).toBe(false);
  });
});
