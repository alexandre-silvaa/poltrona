import { describe, expect, it } from "vitest";
import { customerFormSchema } from "./customer-form.schema";

const VALID = {
  name: "Paciente Exemplo",
  email: "",
  billingType: "PACKAGE",
  amount: 400,
  occurrencesPerMonth: 4,
  startDate: "2026-01-10",
};

describe("customerFormSchema", () => {
  it("aceita paciente sem e-mail", async () => {
    await expect(customerFormSchema.isValid(VALID)).resolves.toBe(true);
  });

  it("recusa e-mail inválido", async () => {
    await expect(customerFormSchema.validate({ ...VALID, email: "abc" })).rejects.toThrow(
      "Informe um e-mail válido",
    );
  });

  it("exige a quantidade de sessões só no pacote", async () => {
    const withoutSessions = { ...VALID, occurrencesPerMonth: null };

    await expect(customerFormSchema.validate(withoutSessions)).rejects.toThrow(
      "Informe a quantidade de sessões",
    );
    await expect(
      customerFormSchema.isValid({ ...withoutSessions, billingType: "SINGLE" }),
    ).resolves.toBe(true);
  });

  it("recusa valor negativo", async () => {
    await expect(customerFormSchema.validate({ ...VALID, amount: -1 })).rejects.toThrow(
      "O valor não pode ser negativo",
    );
  });
});
