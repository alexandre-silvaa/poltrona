import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { ANA, BIA, createDatabase, queryAs } from "./database";

const SEALED_KEY = `v1.${"A".repeat(16)}.${"B".repeat(64)}`;
const SERVER_PART = "C".repeat(43);

let db: PGlite;

beforeAll(async () => {
  db = await createDatabase();
  return () => db.close();
});

type Device = { id?: string; name?: string; sealed?: string; serverPart?: string };

const EMAIL = "ana@exemplo.com";

/** Executa com os dados que o Supabase põe no token do login. */
function queryWithToken<T>(user: string, token: Record<string, unknown>, sql: string, params: unknown[]) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user]);
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: user, ...token })]);
    await tx.exec("set local role authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}

async function authorize(user: string, device: Device = {}) {
  const id = device.id ?? crypto.randomUUID();
  await queryWithToken(
    user,
    { email: EMAIL },
    "insert into public.vault_devices (id, name, sealed, server_part) values ($1, $2, $3, $4)",
    [id, device.name ?? "Chrome no Windows", device.sealed ?? SEALED_KEY, device.serverPart ?? SERVER_PART],
  );
  return id;
}

const secondsAgo = (seconds: number) => Math.floor(Date.now() / 1000) - seconds;

/** Pede a parte do servidor com o login feito da maneira dada. */
const release = (user: string, deviceId: string, amr: unknown, email: string | undefined = EMAIL) =>
  queryWithToken(user, { amr, email }, "select * from public.release_vault_device($1)", [deviceId]);

const byCode = (seconds: number) => [{ method: "otp", timestamp: secondsAgo(seconds) }];

describe("aparelhos autorizados", () => {
  it("lista os da conta, sem a cópia da chave nem a parte do servidor", async () => {
    const id = await authorize(ANA);

    expect(await queryAs(db, ANA, "select id, name from public.vault_devices")).toEqual([
      { id, name: "Chrome no Windows" },
    ]);
    for (const column of ["sealed", "server_part", "*"]) {
      await expect(queryAs(db, ANA, `select ${column} from public.vault_devices`)).rejects.toThrow(
        "permission denied",
      );
    }
    await expect(
      queryAs(db, ANA, "delete from public.vault_devices returning server_part"),
    ).rejects.toThrow("permission denied");
    // Filtrar pela coluna também a revelaria, letra por letra.
    await expect(
      queryAs(db, ANA, "select id from public.vault_devices where server_part like 'C%'"),
    ).rejects.toThrow("permission denied");
  });

  it("não mostra, não remove e não cria em nome de outra conta", async () => {
    const id = await authorize(ANA);

    expect(await queryAs(db, BIA, "select id from public.vault_devices")).toEqual([]);
    expect(await queryAs(db, BIA, "delete from public.vault_devices where id = $1 returning id", [id])).toEqual([]);
    await expect(
      queryAs(
        db,
        BIA,
        "insert into public.vault_devices (id, owner_id, name, sealed, server_part) values ($1, $2, 'x', $3, $4)",
        [crypto.randomUUID(), ANA, SEALED_KEY, SERVER_PART],
      ),
    ).rejects.toThrow("permission denied");
  });

  it("não deixa alterar nem trocar um aparelho que já existe", async () => {
    const id = await authorize(ANA);
    await expect(queryAs(db, ANA, "update public.vault_devices set name = 'outro'")).rejects.toThrow(
      "permission denied",
    );
    await expect(authorize(BIA, { id })).rejects.toMatchObject({ code: "23505" });
  });

  it.each([
    ["sem nome", { name: "" }],
    ["nome comprido", { name: "x".repeat(61) }],
    ["cópia aberta", { sealed: "chave" }],
    ["parte curta", { serverPart: "curta" }],
  ])("recusa %s", async (_, device) => {
    await expect(authorize(BIA, device)).rejects.toThrow("check constraint");
  });

  it("para em 20 aparelhos por conta", async () => {
    for (let count = 0; count < 20; count++) await authorize(BIA);
    await expect(authorize(BIA)).rejects.toMatchObject({ code: "PL003" });
    await queryAs(db, BIA, "delete from public.vault_devices");
    await authorize(BIA);
  });
});

describe("parte do servidor", () => {
  it("sai com um código por e-mail recente", async () => {
    const id = await authorize(ANA);
    const amr = [{ method: "password", timestamp: secondsAgo(9000) }, ...byCode(60)];

    expect(await release(ANA, id, amr)).toEqual([{ sealed: SEALED_KEY, server_part: SERVER_PART }]);
  });

  it.each([
    ["só a senha", [{ method: "password", timestamp: secondsAgo(5) }]],
    ["código de 11 minutos atrás", byCode(660)],
    ["sem método", []],
    ["método em texto", ["otp"]],
    ["código sem hora", [{ method: "otp" }]],
    ["claim ausente", undefined],
    ["claim em outro formato", { method: "otp", timestamp: secondsAgo(5) }],
  ])("não sai com %s", async (_, amr) => {
    const id = await authorize(ANA);
    await expect(release(ANA, id, amr)).rejects.toMatchObject({ code: "PL002" });
  });

  it("não sai para outra conta, mesmo com código recente", async () => {
    const id = await authorize(ANA);
    expect(await release(BIA, id, byCode(5))).toEqual([]);
  });

  it("não sai se o e-mail da conta mudou depois da autorização", async () => {
    // Quem pega o aparelho conectado poderia trocar o e-mail e receber o código no próprio.
    const id = await authorize(ANA);
    expect(await release(ANA, id, byCode(5), "outra@exemplo.com")).toEqual([]);
    expect(await release(ANA, id, byCode(5))).toHaveLength(1);
  });

  it("não sai de um aparelho sem e-mail anotado, nem para um login sem e-mail", async () => {
    const id = crypto.randomUUID();
    await db.query(
      "insert into public.vault_devices (id, owner_id, name, sealed, server_part) values ($1, $2, 'x', $3, $4)",
      [id, ANA, SEALED_KEY, SERVER_PART],
    );
    const release_ = (token: Record<string, unknown>) =>
      queryWithToken(ANA, { amr: byCode(5), ...token }, "select * from public.release_vault_device($1)", [id]);
    expect(await release_({ email: EMAIL })).toEqual([]);
    expect(await release_({})).toEqual([]);
  });

  it("o e-mail anotado vem do login, e ninguém o escolhe nem lê", async () => {
    await expect(
      queryAs(
        db,
        ANA,
        "insert into public.vault_devices (id, name, sealed, server_part, account_email) values ($1, 'x', $2, $3, 'outra@exemplo.com')",
        [crypto.randomUUID(), SEALED_KEY, SERVER_PART],
      ),
    ).rejects.toThrow("permission denied");
    await expect(queryAs(db, ANA, "select account_email from public.vault_devices")).rejects.toThrow(
      "permission denied",
    );
  });

  it("não sai de um aparelho removido", async () => {
    const id = await authorize(ANA);
    await queryAs(db, ANA, "delete from public.vault_devices where id = $1", [id]);
    expect(await release(ANA, id, byCode(5))).toEqual([]);
  });

  it("não atende quem não entrou, e a conferência não é chamada de fora", async () => {
    const callAs = (role: string, sql: string) =>
      db.transaction(async (tx) => {
        await tx.exec(`set local role ${role}`);
        await tx.query(sql);
      });

    await expect(callAs("anon", "select * from public.vault_devices")).rejects.toThrow("permission denied");
    await expect(
      callAs("anon", `select public.release_vault_device('${crypto.randomUUID()}')`),
    ).rejects.toThrow("permission denied");
    await expect(callAs("authenticated", "select public.has_recent_email_code()")).rejects.toThrow(
      "permission denied",
    );
  });
});
