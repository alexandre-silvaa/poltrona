import { describe, expect, it } from "vitest";
import { toFormValues, toProfile } from "../lib/form-values";
import { profileFormSchema } from "./profile-form.schema";

const VALID = toFormValues(null, "Clara Exemplo");

describe("formulário do perfil", () => {
  it("psicanálise só precisa do nome", async () => {
    await expect(profileFormSchema.isValid(VALID)).resolves.toBe(true);
    await expect(profileFormSchema.validate({ ...VALID, name: " " })).rejects.toThrow("Informe o seu nome");
  });

  it.each([["111.444.777-35"], ["12.ABC.345/01DE-35"]])("aceita o documento %s", async (document) => {
    await expect(profileFormSchema.isValid({ ...VALID, document })).resolves.toBe(true);
  });

  it("recusa documento com número errado", async () => {
    await expect(profileFormSchema.validate({ ...VALID, document: "111.444.777-36" })).rejects.toThrow(
      "Confira o CPF ou CNPJ",
    );
  });

  it("psicologia exige CRP e título só com o registro ativo", async () => {
    const active = { ...VALID, practice: "PSYCHOLOGY", crpStatus: "ACTIVE" };
    await expect(profileFormSchema.validate({ ...active, psychologyTitle: "Psicólogo" })).rejects.toThrow(
      "Informe o número do CRP",
    );
    await expect(profileFormSchema.validate({ ...active, crp: "06/12345" })).rejects.toThrow(
      "Escolha como você assina",
    );
    await expect(profileFormSchema.isValid({ ...active, crpStatus: "INACTIVE" })).resolves.toBe(true);
  });

  it("outra atuação exige o título, e não o registro", async () => {
    const other = { ...VALID, practice: "OTHER" };
    await expect(profileFormSchema.validate(other)).rejects.toThrow("Informe como você assina");
    await expect(profileFormSchema.isValid({ ...other, otherTitle: "Terapeuta" })).resolves.toBe(true);
  });
});

describe("do formulário para o perfil", () => {
  it("guarda o documento sem pontuação e o CRP sem a sigla", () => {
    const profile = toProfile({ ...VALID, document: "12.abc.345/01de-35", crp: "CRP 06/12345" });
    expect(profile).toMatchObject({ document: "12ABC34501DE35", crp: "06/12345" });
  });

  it("vai e volta sem mudar nada", () => {
    const profile = toProfile({ ...VALID, document: "111.444.777-35", crpStatus: "INACTIVE" });
    expect(toProfile(toFormValues(profile, "Outro nome"))).toEqual(profile);
  });
});
