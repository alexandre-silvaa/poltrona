import { beforeEach, describe, expect, it } from "vitest";
import { createFakeSupabase, OWNER, type RecordedRequest } from "../../../../tests/support/fake-supabase";
import { createVaultDeviceRepository } from "./create-vault-device-repository";

const EMAIL = "ana@exemplo.com";
const released = { sealed: "copia", server_part: "metade" };

let account: ReturnType<typeof createFakeSupabase>;
let byCode: ReturnType<typeof createFakeSupabase>;
let failures: string[];
let rows: unknown;
let repository: ReturnType<typeof createVaultDeviceRepository>;

const answer = (request: RecordedRequest) => {
  const failure = failures.findIndex((path) => request.path.endsWith(path));
  if (failure >= 0) {
    failures.splice(failure, 1);
    return { rows: { code: "otp_expired", error_code: "otp_expired", msg: "x", message: "x" }, status: 403 };
  }
  if (request.path.endsWith("/verify")) {
    const user = { id: OWNER, aud: "authenticated", email: EMAIL };
    return { rows: { access_token: "token-do-codigo", token_type: "bearer", expires_in: 3600, refresh_token: "r", user } };
  }
  if (request.path.includes("/rpc/")) return { rows };
  return { rows: [] };
};

beforeEach(() => {
  failures = [];
  rows = [released];
  account = createFakeSupabase(answer);
  byCode = createFakeSupabase(answer);
  repository = createVaultDeviceRepository(account.client, byCode.client);
});

const paths = (fake: typeof account) => fake.requests.map((request) => request.path.replace("/auth/v1", ""));
const input = { email: EMAIL, code: "123456", deviceId: "aparelho-1" };

describe("aparelhos no Supabase", () => {
  it("pede só o que a tabela deixa ler", async () => {
    await repository.list();
    expect(account.requests[0]!.params.get("select")).toBe("id,name,created_at");
  });

  it("inclui sem pedir a linha de volta, porque ela não é legível", async () => {
    await repository.add({ id: "1", name: "Chrome no Windows", sealed: "copia", serverPart: "metade" });
    expect(account.requests[0]).toMatchObject({
      method: "POST",
      body: { id: "1", name: "Chrome no Windows", sealed: "copia", server_part: "metade" },
    });
    expect(account.requests[0]!.params.has("select")).toBe(false);
  });

  it("pede o código sem criar conta", async () => {
    await repository.requestCode(EMAIL);
    expect(byCode.requests[0]).toMatchObject({ body: { email: EMAIL, create_user: false } });
    expect(account.requests).toEqual([]);
  });

  it("entra com o código em um login à parte e sai em seguida", async () => {
    expect(await repository.release(input)).toEqual({ sealed: "copia", serverPart: "metade" });

    expect(paths(byCode)).toEqual(["/verify", "/rpc/release_vault_device", "/logout"]);
    expect(byCode.requests[0]!.body).toMatchObject({ email: EMAIL, token: "123456", type: "email" });
    expect(byCode.requests[1]!.body).toEqual({ p_device_id: "aparelho-1" });
    expect(account.requests).toEqual([]);
  });

  it("não pede a parte do servidor se o código estiver errado", async () => {
    failures = ["/verify"];
    await expect(repository.release(input)).rejects.toMatchObject({ code: "otp_expired" });
    expect(paths(byCode)).toEqual(["/verify"]);
  });

  it("não gasta outro código quando só o segundo passo falha", async () => {
    failures = ["/release_vault_device"];
    await expect(repository.release(input)).rejects.toBeDefined();
    await repository.release(input);

    expect(paths(byCode).filter((path) => path === "/verify")).toHaveLength(1);
  });

  it("avisa quando o aparelho foi removido", async () => {
    rows = [];
    await expect(repository.release(input)).rejects.toMatchObject({ code: "vault_device_removed" });
  });
});
