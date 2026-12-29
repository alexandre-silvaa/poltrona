import { describe, expect, it } from "vitest";
import { matchesSearch } from "./search";

describe("matchesSearch", () => {
  it.each([
    ["João Prado", "joao"],
    ["Joao Prado", "JOÃO"],
    ["Marina Lopes", "  lopes "],
    ["Marina Lopes", ""],
    ["Marina  Lopes", "marina lopes"],
  ])("encontra %j por %j", (text, search) => {
    expect(matchesSearch(search, text)).toBe(true);
  });

  it("procura em todos os campos e ignora os vazios", () => {
    expect(matchesSearch("exemplo", "Marina", null, "marina@exemplo.com")).toBe(true);
    expect(matchesSearch("exemplo", "Marina", null, undefined)).toBe(false);
  });
});
