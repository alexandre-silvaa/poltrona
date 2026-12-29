import { describe, expect, it } from "vitest";
import { createPasswordResetRepository, type PasswordResetAuth } from "./create-password-reset-repository";

type Failures = Partial<Record<keyof PasswordResetAuth, { code: string }[]>>;

/** Login falso: anota as chamadas e falha na ordem pedida. */
function createFakeAuth(failures: Failures = {}) {
  const calls: unknown[][] = [];
  const answer = (method: keyof PasswordResetAuth) => async (...args: unknown[]) => {
    calls.push([method, ...args]);
    return { error: failures[method]?.shift() ?? null };
  };

  return {
    calls,
    auth: {
      resetPasswordForEmail: answer("resetPasswordForEmail"),
      verifyOtp: answer("verifyOtp"),
      updateUser: answer("updateUser"),
      signOut: answer("signOut"),
    } as PasswordResetAuth,
  };
}

const input = { email: "ana@exemplo.com", code: "123456", password: "Nova-senha-1" };
const verify = ["verifyOtp", { email: "ana@exemplo.com", token: "123456", type: "recovery" }];
const update = ["updateUser", { password: "Nova-senha-1" }];
const leaveOthers = ["signOut", { scope: "others" }];

describe("recuperar a senha", () => {
  it("pede o código pelo e-mail", async () => {
    const { auth, calls } = createFakeAuth();
    await createPasswordResetRepository(auth).requestCode("ana@exemplo.com");

    expect(calls).toEqual([["resetPasswordForEmail", "ana@exemplo.com"]]);
  });

  it("confere o código, troca a senha e sai dos outros aparelhos", async () => {
    const { auth, calls } = createFakeAuth();
    const result = await createPasswordResetRepository(auth).changePassword(input);

    expect(calls).toEqual([verify, update, leaveOthers]);
    expect(result).toEqual({ othersSignedOut: true });
  });

  it("não troca a senha se o código estiver errado", async () => {
    const { auth, calls } = createFakeAuth({ verifyOtp: [{ code: "otp_expired" }] });

    await expect(createPasswordResetRepository(auth).changePassword(input)).rejects.toEqual({
      code: "otp_expired",
    });
    expect(calls).toEqual([verify]);
  });

  it("não gasta outro código quando a senha é recusada", async () => {
    const { auth, calls } = createFakeAuth({ updateUser: [{ code: "same_password" }] });
    const repository = createPasswordResetRepository(auth);

    await expect(repository.changePassword(input)).rejects.toEqual({ code: "same_password" });
    await repository.changePassword({ ...input, password: "Outra-senha-2" });

    expect(calls).toEqual([
      verify,
      update,
      ["updateUser", { password: "Outra-senha-2" }],
      leaveOthers,
    ]);
  });

  it("confere de novo quando o e-mail ou o código mudam", async () => {
    const { auth, calls } = createFakeAuth({
      updateUser: [{ code: "same_password" }, { code: "same_password" }],
    });
    const repository = createPasswordResetRepository(auth);

    await expect(repository.changePassword(input)).rejects.toBeDefined();
    await expect(repository.changePassword({ ...input, code: "654321" })).rejects.toBeDefined();
    await repository.changePassword({ ...input, email: "bia@exemplo.com" });

    expect(calls.filter(([method]) => method === "verifyOtp")).toHaveLength(3);
  });

  it("avisa quando não conseguiu sair dos outros aparelhos", async () => {
    const { auth } = createFakeAuth({ signOut: [{ code: "unexpected_failure" }] });

    expect(await createPasswordResetRepository(auth).changePassword(input)).toEqual({
      othersSignedOut: false,
    });
  });
});
