import { describe, expect, it } from "vitest";
import type { ProfessionalProfile } from "@/features/profile/types/profile.types";
import { nextReceiptNumber, payerOf, receiptOf, type ReceiptInput, type Run } from "./receipt";

const profile: ProfessionalProfile = {
  name: "Clara Exemplo",
  document: "11144477735",
  practice: "PSYCHOANALYSIS",
  psychologyTitle: null,
  crp: null,
  isCrpActive: false,
  otherTitle: null,
  otherRegistration: null,
  psychoanalysisRegistration: "Registro 1234/SP",
  serviceName: "Atendimento psicanalítico online",
  city: "Campinas/SP",
  logo: null,
};
const adult = { name: "Marina Lopes", birthDate: "1990-05-10", cpf: "52998224725", guardian: null };
const child = {
  name: "Téo Almeida",
  birthDate: "2015-03-02",
  cpf: null,
  guardian: { name: "Carla Almeida", cpf: "52998224725" },
};

const input: ReceiptInput = {
  profile,
  customer: adult,
  amount: 190,
  paidOn: "2026-12-09",
  method: "PIX",
  referenceMonth: null,
  number: 10,
  service: "dois atendimentos psicanalíticos online",
  dates: ["2026-12-21", "2026-12-10"],
  issuedOn: "2026-12-22",
};

const textOf = (runs: Run[]) => runs.map(({ text }) => text).join("").replace(/\u00a0/g, " ");
const bodyOf = (change: Partial<ReceiptInput> = {}) => textOf(receiptOf({ ...input, ...change })!.body);

describe("recibo", () => {
  it("segue o modelo de quem atende", () => {
    const receipt = receiptOf(input)!;
    expect(receipt.title).toBe("RECIBO DE PAGAMENTO NÚMERO 010 - Via cliente");
    expect(textOf(receipt.body)).toBe(
      "Eu, Clara Exemplo, psicanalista Registro 1234/SP, CPF nº 111.444.777-35, residente em Campinas/SP, " +
        "declaro que recebi de Marina Lopes, CPF nº 529.982.247-25, a quantia de R$ 190,00 (cento e noventa reais), " +
        "referente ao pagamento antecipado, via Pix, de dois atendimentos psicanalíticos online, " +
        "realizados nas seguintes datas: 10/12/2026 e 21/12/2026.",
    );
    expect(receipt.statement).toBe(
      "Declaro que o presente recibo é emitido para fins de comprovação de pagamento.",
    );
    expect(receipt.placeAndDate).toBe("Campinas/SP, 22 de dezembro de 2026.");
    expect(receipt.signature).toEqual(["Clara Exemplo", "CPF 111.444.777-35"]);
    expect(receipt.fileName).toBe("recibo-010-2026-12-22");
  });

  it("destaca nome, valor, atendimento e datas", () => {
    const bold = receiptOf(input)!.body.filter((run) => run.bold);
    expect(bold.map((run) => textOf([run]))).toEqual([
      "Clara Exemplo",
      "R$ 190,00 (cento e noventa reais)",
      "dois atendimentos psicanalíticos online",
      "10/12/2026 e 21/12/2026",
    ]);
  });

  it("não diz que foi realizada a sessão que ainda vai acontecer", () => {
    expect(bodyOf({ issuedOn: "2026-12-09" })).toContain("online, nas seguintes datas: 10/12/2026");
  });

  it("só é antecipado quando o pagamento vem antes da primeira sessão", () => {
    expect(bodyOf({ paidOn: "2026-12-10" })).toContain("referente ao pagamento, via Pix, de");
  });

  it("menor de idade: sai no nome do responsável e diz de quem é o atendimento", () => {
    const text = bodyOf({
      customer: child,
      service: "um atendimento psicanalítico online",
      dates: ["2026-10-16"],
    });
    expect(text).toContain("recebi de Carla Almeida, CPF nº 529.982.247-25, a quantia");
    expect(text).toContain("um atendimento psicanalítico online de Téo Almeida, realizado na seguinte data: 16/10/2026.");
  });

  it("vale a idade no dia do pagamento, e não a de hoje", () => {
    const teen = { ...child, birthDate: "2008-12-10" };
    expect(payerOf(teen, "2026-12-09")).toEqual({ name: "Carla Almeida", cpf: "52998224725", isGuardian: true });
    expect(payerOf(teen, "2026-12-10")).toMatchObject({ name: "Téo Almeida", isGuardian: false });
  });

  it("menor sem responsável não tem recibo", () => {
    expect(receiptOf({ ...input, customer: { ...child, guardian: null } })).toBeNull();
  });

  it("deixa de fora o que não foi preenchido", () => {
    const text = bodyOf({
      profile: { ...profile, document: null, city: undefined, psychoanalysisRegistration: undefined },
      customer: { ...adult, cpf: null },
      method: null,
      dates: [],
      service: "atendimentos",
      referenceMonth: "2026-09-01",
    });
    expect(text).toBe(
      "Eu, Clara Exemplo, psicanalista, declaro que recebi de Marina Lopes a quantia de R$ 190,00 (cento e noventa reais), " +
        "referente ao pagamento de atendimentos, no mês de setembro de 2026.",
    );
    const receipt = receiptOf({ ...input, profile: { ...profile, city: null } })!;
    expect(receipt.placeAndDate).toBe("22 de dezembro de 2026.");
  });

  it("com CRP inativo, não sai título nem registro de psicologia", () => {
    const text = bodyOf({
      profile: { ...profile, practice: "PSYCHOLOGY", crp: "06/12345", psychologyTitle: "Psicóloga" },
    });
    expect(text).toMatch(/^Eu, Clara Exemplo, CPF nº/);
  });

  it("sugere o número seguinte ao maior já usado", () => {
    expect(nextReceiptNumber([])).toBe(1);
    expect(nextReceiptNumber([{ paymentId: "a", number: 10 }, { paymentId: "b", number: 8 }])).toBe(11);
  });
});
