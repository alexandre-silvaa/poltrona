import { describe, expect, it } from "vitest";
import { amountInWords, integerInWords } from "./number-in-words";

describe("valor por extenso", () => {
  it.each([
    [190, "cento e noventa reais"],
    [88, "oitenta e oito reais"],
    [1, "um real"],
    [100, "cem reais"],
    [101, "cento e um reais"],
    [0.01, "um centavo"],
    [0.5, "cinquenta centavos"],
    [1.01, "um real e um centavo"],
    [16.7, "dezesseis reais e setenta centavos"],
    [1000, "mil reais"],
    [1001, "mil e um reais"],
    [1200, "mil e duzentos reais"],
    [1234.56, "mil duzentos e trinta e quatro reais e cinquenta e seis centavos"],
    [2100, "dois mil e cem reais"],
    [21345, "vinte e um mil trezentos e quarenta e cinco reais"],
    [1_000_000, "um milhão de reais"],
    [2_000_350, "dois milhões trezentos e cinquenta reais"],
    [1_000_100, "um milhão e cem reais"],
  ])("%s", (amount, words) => {
    expect(amountInWords(amount)).toBe(words);
  });

  it("não perde centavo na conta com decimais", () => {
    expect(amountInWords(1.15)).toBe("um real e quinze centavos");
    expect(amountInWords(0.29)).toBe("vinte e nove centavos");
  });

  it("concorda com palavra feminina", () => {
    expect([1, 2, 21, 22, 12].map((value) => integerInWords(value, true))).toEqual([
      "uma",
      "duas",
      "vinte e uma",
      "vinte e duas",
      "doze",
    ]);
  });
});
