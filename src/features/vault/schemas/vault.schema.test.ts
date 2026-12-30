import { describe, expect, it } from "vitest";
import { formatRecoveryCode } from "@/shared/vault/crypto/recovery-code";
import {
  codeCheckSchema,
  confirmPassphraseSchema,
  deviceRecoverSchema,
  newPassphraseSchema,
  recoverSchema,
} from "./vault.schema";

const phrase = "abacate abaixo abalar abater abduzir";
const code = formatRecoveryCode(Uint8Array.from({ length: 16 }, (_, index) => index * 9 + 1));
const groups = code.split("-");

describe("confirmar a frase com o cofre aberto", () => {
  it("pede só a frase", async () => {
    await expect(confirmPassphraseSchema.validate({ passphrase: phrase })).resolves.toEqual({ passphrase: phrase });
    await expect(confirmPassphraseSchema.validate({ passphrase: "" })).rejects.toThrow("Informe a frase");
  });
});

describe("frase nova com código por e-mail", () => {
  const input = { code: "123 456", passphrase: phrase, confirmation: phrase };

  it("aceita o código com espaço e exige uma frase forte", async () => {
    await expect(deviceRecoverSchema.validate(input)).resolves.toMatchObject({ code: "123456" });
    await expect(deviceRecoverSchema.validate({ ...input, code: "abc" })).rejects.toThrow("só números");
    await expect(
      deviceRecoverSchema.validate({ ...input, passphrase: "senha123", confirmation: "senha123" }),
    ).rejects.toBeDefined();
  });
});

describe("frase nova", () => {
  it("aceita a repetição com maiúscula ou espaço a mais", async () => {
    await expect(
      newPassphraseSchema.validate({ passphrase: phrase, confirmation: ` Abacate abaixo  abalar abater abduzir ` }),
    ).resolves.toBeDefined();
  });

  it.each([
    [{ passphrase: "curta", confirmation: "curta" }, /4 palavras/],
    [{ passphrase: phrase, confirmation: `${phrase} x` }, /não é igual/],
    [{ passphrase: "", confirmation: "" }, /Informe|4 palavras|Repita/],
  ])("recusa %o", async (data, message) => {
    await expect(newPassphraseSchema.validate(data)).rejects.toThrow(message);
  });
});

describe("recuperação", () => {
  it("confere o código antes de tentar abrir", async () => {
    const data = { code, passphrase: phrase, confirmation: phrase };
    await expect(recoverSchema.validate(data)).resolves.toBeDefined();
    await expect(recoverSchema.validate({ ...data, code: `${code.slice(0, -1)}` })).rejects.toThrow(/código/);
  });
});

describe("conferência do código guardado", () => {
  const schema = codeCheckSchema(code, [2, 5]);

  it("aceita as duas partes pedidas, em minúsculas também", async () => {
    await expect(
      schema.validate({ first: groups[2]!.toLowerCase(), second: ` ${groups[5]} ` }),
    ).resolves.toBeDefined();
  });

  it("recusa partes trocadas ou vazias", async () => {
    await expect(schema.validate({ first: groups[5], second: groups[2] })).rejects.toThrow();
    await expect(schema.validate({ first: "", second: "" })).rejects.toThrow();
  });
});
