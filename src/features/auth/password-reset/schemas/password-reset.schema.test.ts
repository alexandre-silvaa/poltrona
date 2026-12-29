import { describe, expect, it } from "vitest";
import { newPasswordSchema, requestCodeSchema } from "./password-reset.schema";

const valid = { code: "123456", password: "Nova-senha-1", confirmPassword: "Nova-senha-1" };
const errorOf = (value: object) =>
  newPasswordSchema.validate(value).then(
    () => null,
    (error: Error) => error.message,
  );

describe("formulários de senha esquecida", () => {
  it("aceita o código com espaços, como vem no e-mail", async () => {
    expect((await newPasswordSchema.validate({ ...valid, code: " 123 456 " })).code).toBe("123456");
  });

  it.each(["12345", "12345678901", "12a456", ""])("recusa o código %j", async (code) => {
    expect(await errorOf({ ...valid, code })).toBeTruthy();
  });

  it("segue a mesma regra de senha do cadastro", async () => {
    expect(await errorOf({ ...valid, password: "fraca", confirmPassword: "fraca" })).toBeTruthy();
    expect(await errorOf({ ...valid, confirmPassword: "Outra-senha-2" })).toBe(
      "As senhas devem ser iguais",
    );
    expect(await errorOf(valid)).toBeNull();
  });

  it("tira espaços do e-mail", async () => {
    expect(await requestCodeSchema.validate({ email: " ana@exemplo.com " })).toEqual({
      email: "ana@exemplo.com",
    });
  });
});
