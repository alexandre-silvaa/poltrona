import { describe, expect, it } from "vitest";
import { formatDocument, isCnpj, isCpf, normalizeDocument } from "./document";

// Números de exemplo, usados em documentação de validadores.
describe("CPF", () => {
  it.each(["111.444.777-35", "11144477735", " 111 444 777 35 ", "123.456.789-09"])("aceita %s", (value) => {
    expect(isCpf(value)).toBe(true);
  });

  it.each([
    ["primeiro dígito errado", "111.444.777-45"],
    ["segundo dígito errado", "111.444.777-36"],
    ["números iguais, que passam na conta", "111.111.111-11"],
    ["curto", "111.444.777-3"],
    ["comprido", "111.444.777-355"],
    ["com letra", "111.444.77A-35"],
    ["vazio", ""],
    ["um CNPJ", "11.222.333/0001-81"],
  ])("recusa %s", (_, value) => {
    expect(isCpf(value)).toBe(false);
  });
});

describe("CNPJ", () => {
  it.each([
    ["só com números", "11.222.333/0001-81"],
    ["com letras, o exemplo da Receita Federal", "12.ABC.345/01DE-35"],
    ["com letras minúsculas", "12abc34501de35"],
  ])("aceita %s", (_, value) => {
    expect(isCnpj(value)).toBe(true);
  });

  it.each([
    ["dígito errado", "11.222.333/0001-82"],
    ["letra trocada", "12.ABD.345/01DE-35"],
    ["letra no dígito verificador", "12.ABC.345/01DE-3A"],
    ["tudo zero, que passa na conta", "00.000.000/0000-00"],
    ["letra com acento", "12.ÁBC.345/01DE-35"],
    ["um CPF", "111.444.777-35"],
  ])("recusa %s", (_, value) => {
    expect(isCnpj(value)).toBe(false);
  });
});

describe("escrita do documento", () => {
  it("guarda sem pontuação e em maiúsculas", () => {
    expect(normalizeDocument(" 12.abc.345/01de-35 ")).toBe("12ABC34501DE35");
  });

  it("mostra com a pontuação de cada um", () => {
    expect(formatDocument("11144477735")).toBe("111.444.777-35");
    expect(formatDocument("12ABC34501DE35")).toBe("12.ABC.345/01DE-35");
  });

  it("não mexe no que não reconhece", () => {
    expect(formatDocument("123")).toBe("123");
  });
});
