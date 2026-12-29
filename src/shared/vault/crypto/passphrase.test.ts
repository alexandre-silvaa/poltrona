import { describe, expect, it } from "vitest";
import { wordlist } from "@scure/bip39/wordlists/portuguese.js";
import { checkPassphrase, generatePassphrase, normalizePassphrase } from "./passphrase";

describe("frase do cofre", () => {
  it("sorteia cinco palavras da lista", () => {
    const words = generatePassphrase().split(" ");
    expect(words).toHaveLength(5);
    expect(words.every((word) => wordlist.includes(word))).toBe(true);
    expect(generatePassphrase()).not.toBe(generatePassphrase());
  });

  it("toda frase sorteada é aceita", () => {
    for (let round = 0; round < 500; round++) expect(checkPassphrase(generatePassphrase())).toBeNull();
  });

  it("ignora maiúsculas, espaços sobrando e a forma de escrever o acento", () => {
    expect(normalizePassphrase("  Casa   VERDE\tdo Avô ")).toBe("casa verde do avô");
    expect(normalizePassphrase("avô")).toBe(normalizePassphrase("avô"));
  });

  it("recusa frase curta ou repetitiva", () => {
    expect(checkPassphrase("minha frase")).toMatch(/16 caracteres/);
    expect(checkPassphrase(`${"a".repeat(8)}      ${"a".repeat(8)}`)).toBeTruthy();
    expect(checkPassphrase("abababababababababab")).toMatch(/varie/i);
    expect(checkPassphrase("o gato subiu no telhado azul")).toBeNull();
  });
});
