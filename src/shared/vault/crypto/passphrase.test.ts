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
    expect(checkPassphrase("um dia de sol")).toMatch(/16 caracteres/);
    expect(checkPassphrase(`${"a".repeat(8)}      ${"a".repeat(8)}`)).toBeTruthy();
    expect(checkPassphrase("aba bab abab baba ababab")).toMatch(/varie/i);
    expect(checkPassphrase("o gato subiu no telhado azul")).toBeNull();
  });

  it.each([
    "1234567890123456",
    "senha12345678910",
    "senhasenha123456",
    "qwertyuiopasdfgh",
    "1234 5678 9012 3456",
    "senha senha senha senha 123",
    "a b c d e f g h i j k",
  ])("recusa %j, que seria das primeiras a ser testada", (phrase) => {
    expect(checkPassphrase(phrase)).toMatch(/4 palavras/);
  });
});
