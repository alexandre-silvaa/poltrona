import { describe, expect, it } from "vitest";
import { formatLongDay, formatMonth, formatShortDay } from "./date";

describe("formatLongDay", () => {
  it.each([
    [new Date(2026, 11, 28), "Segunda, 28 de dezembro"],
    [new Date(2027, 0, 2), "Sábado, 2 de janeiro"],
    [new Date(2027, 2, 9), "Terça, 9 de março"],
  ])("%s", (date, expected) => {
    expect(formatLongDay(date)).toBe(expected);
  });
});

describe("formatShortDay", () => {
  const today = new Date(2026, 11, 28);

  it("omite o ano atual", () => {
    expect(formatShortDay(new Date(2026, 11, 20), today)).toBe("20/12");
  });

  it("mostra o ano quando é outro", () => {
    expect(formatShortDay(new Date(2027, 0, 4), today)).toBe("04/01/2027");
  });
});

describe("formatMonth", () => {
  const today = new Date(2026, 11, 28);

  it("omite o ano atual", () => {
    expect(formatMonth(new Date(2026, 10, 1), today)).toBe("novembro");
  });

  it("mostra o ano quando é outro", () => {
    expect(formatMonth(new Date(2027, 0, 1), today)).toBe("janeiro de 2027");
  });
});
