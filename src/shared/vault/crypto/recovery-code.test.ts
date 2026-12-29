import { describe, expect, it } from "vitest";
import { formatRecoveryCode, generateRecoveryCode, parseRecoveryCode } from "./recovery-code";

const secret = Uint8Array.from({ length: 16 }, (_, index) => index * 16 + 7);

describe("código de recuperação", () => {
  it("tem 7 grupos de 4 e volta aos mesmos 16 bytes", () => {
    const code = formatRecoveryCode(secret);
    expect(code).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(parseRecoveryCode(code)).toEqual(secret);
  });

  it("aceita minúsculas, espaços e letras fáceis de confundir", () => {
    const code = formatRecoveryCode(new Uint8Array(16));
    expect(parseRecoveryCode(code.toLowerCase().replaceAll("-", " "))).toEqual(new Uint8Array(16));
    expect(parseRecoveryCode(code.replaceAll("0", "O"))).toEqual(new Uint8Array(16));
  });

  it("percebe qualquer letra trocada e vizinhas invertidas", () => {
    const code = formatRecoveryCode(secret).replaceAll("-", "");
    for (let index = 0; index < code.length; index++) {
      const other = code[index] === "7" ? "8" : "7";
      expect(parseRecoveryCode(code.slice(0, index) + other + code.slice(index + 1))).toBeNull();
      if (index > 0 && code[index] !== code[index - 1]) {
        const swapped = code.slice(0, index - 1) + code[index] + code[index - 1] + code.slice(index + 1);
        expect(parseRecoveryCode(swapped)).toBeNull();
      }
    }
  });

  it.each(["", "abc", "UUUU-UUUU-UUUU-UUUU-UUUU-UUUU-UUUU", "0".repeat(29)])("recusa %j", (text) => {
    expect(parseRecoveryCode(text)).toBeNull();
  });

  it("sorteia um código diferente a cada vez", () => {
    expect(generateRecoveryCode()).not.toBe(generateRecoveryCode());
  });
});
