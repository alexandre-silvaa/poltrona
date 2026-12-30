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

  it("aceita paciente sem nascimento, CPF nem responsável", async () => {
    await expect(customerFormSchema.validate(VALID)).resolves.toMatchObject({
      birthDate: "",
      cpf: "",
      guardianName: "",
      guardianCpf: "",
    });
  });

  it.each([
    ["CPF errado", { cpf: "111.444.777-36" }, "Confira o CPF"],
    ["CPF do responsável errado", { guardianName: "Carla", guardianCpf: "123" }, "Confira o CPF"],
    ["CPF do responsável sem o nome", { guardianCpf: "111.444.777-35" }, "Informe o nome do responsável"],
    ["nascimento no futuro", { birthDate: "2999-01-01" }, "A data não pode ser no futuro"],
    ["ano digitado pela metade", { birthDate: "0201-05-10" }, "Confira o ano"],
  ])("recusa %s", async (_, change, message) => {
    await expect(customerFormSchema.validate({ ...VALID, ...change })).rejects.toThrow(message);
  });

  it("aceita os dados completos de um menor", async () => {
    const minor = {
      birthDate: "2015-05-10",
      cpf: "111.444.777-35",
      guardianName: "Carla Exemplo",
      guardianCpf: "12345678909",
    };
    await expect(customerFormSchema.isValid({ ...VALID, ...minor })).resolves.toBe(true);
  });

  it("recusa valor negativo", async () => {
    await expect(customerFormSchema.validate({ ...VALID, amount: -1 })).rejects.toThrow(
      "O valor não pode ser negativo",
    );
  });
});
