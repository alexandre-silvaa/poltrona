import { describe, expect, it } from "vitest";
import { parseIdleMinutes } from "./idle-minutes";

describe("parseIdleMinutes", () => {
  it("aceita só as opções da tela", () => {
    expect(parseIdleMinutes("5")).toBe(5);
    expect(parseIdleMinutes("60")).toBe(60);
  });

  it.each([null, "", "abc", "0", "-5", "999999", "7"])("usa 15 para %j", (value) => {
    expect(parseIdleMinutes(value)).toBe(15);
  });
});
