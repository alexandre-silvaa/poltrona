import { describe, expect, it } from "vitest";
import { ageOn, isMinorOn } from "./age";

describe("idade em um dia", () => {
  it.each([
    ["véspera do aniversário", "2008-12-30", "2026-12-29", 17],
    ["no aniversário", "2008-12-30", "2026-12-30", 18],
    ["no dia em que nasceu", "2026-12-29", "2026-12-29", 0],
    // Código Civil, art. 132, § 3º: sem o dia correspondente, vale o seguinte.
    ["nascido em 29/02, no dia 28/02 de ano comum", "2008-02-29", "2026-02-28", 17],
    ["nascido em 29/02, no dia 01/03 de ano comum", "2008-02-29", "2026-03-01", 18],
    ["nascido em 29/02, em ano bissexto", "2008-02-29", "2028-02-29", 20],
  ])("%s", (_, birthDate, day, age) => {
    expect(ageOn(birthDate, day)).toBe(age);
  });

  it("deixa de ser menor no dia em que faz 18", () => {
    expect(isMinorOn("2008-12-30", "2026-12-29")).toBe(true);
    expect(isMinorOn("2008-12-30", "2026-12-30")).toBe(false);
  });
});
