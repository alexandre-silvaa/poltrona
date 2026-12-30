import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { ANA, BIA, applyMigrations, createDatabase, queryAs, saveCustomer, SEALED } from "./database";

const VAULT_MIGRATION = "20261229120000_vault.sql";
const SALT = "A".repeat(22);
const WRAPPED = JSON.stringify({ v: 1, kdf: { name: "argon2id", salt: SALT }, sealed: SEALED });

let db: PGlite;

beforeAll(async () => {
  db = await createDatabase();
  return () => db.close();
});

const addKey = (user: string, kind: string, version: number, wrapped = WRAPPED) =>
  queryAs<{ version: number }>(
    db,
    user,
    "insert into public.vault_keys (kind, version, wrapped) values ($1, $2, $3) returning version",
    [kind, version, wrapped],
  );

describe("cópias da chave do cofre", () => {
  it("cria frase e código juntos, uma vez só", async () => {
    const create = () =>
      queryAs(
        db,
        ANA,
        `insert into public.vault_keys (kind, version, wrapped)
         values ('passphrase', 1, $1), ('recovery', 1, $1) returning id`,
        [WRAPPED],
      );

    expect(await create()).toHaveLength(2);
    await expect(create()).rejects.toMatchObject({ code: "23505" });
  });

  it("guarda a cópia anterior ao trocar a frase", async () => {
    await addKey(ANA, "passphrase", 2);
    expect(
      await queryAs(
        db,
        ANA,
        "select kind, version from public.vault_keys order by kind, version",
      ),
    ).toEqual([
      { kind: "passphrase", version: 1 },
      { kind: "passphrase", version: 2 },
      { kind: "recovery", version: 1 },
    ]);
  });

  it.each([2, 4, 1000, 0, -1])("só aceita a versão seguinte (recusa %d)", async (version) => {
    await expect(addKey(ANA, "passphrase", version)).rejects.toBeDefined();
  });

  it("não altera nem apaga, nem a própria", async () => {
    await expect(queryAs(db, ANA, "update public.vault_keys set wrapped = '{}'")).rejects.toThrow(
      "permission denied",
    );
    await expect(queryAs(db, ANA, "delete from public.vault_keys")).rejects.toThrow("permission denied");
  });

  it("não mostra nem cria a de outra conta", async () => {
    expect(await queryAs(db, BIA, "select id from public.vault_keys")).toEqual([]);
    await expect(
      queryAs(
        db,
        BIA,
        "insert into public.vault_keys (owner_id, kind, version, wrapped) values ($1, 'passphrase', 1, $2)",
        [ANA, WRAPPED],
      ),
    ).rejects.toThrow("row-level security");
  });

  it("não mostra nada a quem não entrou", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select * from public.vault_keys");
      }),
    ).rejects.toThrow("permission denied");
  });

  it("para em 50 versões, para ninguém entupir o cofre de cópias falsas", async () => {
    for (let version = 1; version <= 50; version++) await addKey(BIA, "recovery", version);
    await expect(addKey(BIA, "recovery", 51)).rejects.toMatchObject({ code: "54000" });
  });

  it.each([
    ["nula", null],
    ["lista", []],
    ["texto", "texto"],
    ["vazia", {}],
    ["sem a conta", { sealed: SEALED }],
    ["sem conteúdo", { kdf: { salt: SALT } }],
    ["sem sal", { kdf: {}, sealed: SEALED }],
    ["sal em lista", { kdf: { salt: [SALT] }, sealed: SEALED }],
    ["conteúdo em lista", { kdf: { salt: SALT }, sealed: [SEALED] }],
  ])("recusa cópia malformada: %s", async (_, wrapped) => {
    await expect(addKey(BIA, "passphrase", 1, JSON.stringify(wrapped))).rejects.toThrow("check constraint");
  });

  it("recusa tipo desconhecido e conteúdo grande demais", async () => {
    await expect(addKey(BIA, "outro", 1)).rejects.toThrow("check constraint");
    await expect(
      addKey(BIA, "passphrase", 1, JSON.stringify({ ...JSON.parse(WRAPPED), lixo: "x".repeat(5000) })),
    ).rejects.toThrow("check constraint");
  });
});

describe("o banco só guarda conteúdo cifrado", () => {
  it.each(["Marina Lopes", "", '{"name":"Marina"}', "v1.curto.abc", `v2.${"A".repeat(16)}.BBBB`])(
    "recusa %j como paciente",
    async (sealed) => {
      await expect(
        queryAs(db, ANA, "insert into public.customers (sealed) values ($1)", [sealed]),
      ).rejects.toThrow("check constraint");
    },
  );

  it("recusa observação aberta numa cobrança e aceita sem observação", async () => {
    const { customerId } = await saveCustomer(db, ANA);
    const insert = (sealed: string | null) =>
      queryAs(
        db,
        ANA,
        `insert into public.payments (customer_id, amount, due_date, sealed)
         values ($1, 1, '2026-07-01', $2) returning id`,
        [customerId, sealed],
      );

    await expect(insert("pagou em dinheiro")).rejects.toThrow("check constraint");
    expect(await insert(null)).toHaveLength(1);
    expect(await insert(SEALED)).toHaveLength(1);
  });

  it("não sobrou coluna de texto aberto", async () => {
    const { rows } = await db.query(
      `select table_name, column_name from information_schema.columns
       where table_schema = 'public' and column_name in ('name', 'email', 'account_email', 'phone', 'notes')
       order by 1, 2`,
    );
    // De quem usa, e nunca de paciente: o nome do cadastro, o e-mail da conta e o do
    // navegador ("Chrome no Windows").
    expect(rows).toEqual([
      { table_name: "profiles", column_name: "name" },
      { table_name: "vault_devices", column_name: "account_email" },
      { table_name: "vault_devices", column_name: "name" },
    ]);
  });

  it("não deixa a função antiga, que recebia texto aberto", async () => {
    const { rows } = await db.query<{ args: string }>(
      `select pg_get_function_arguments(oid) as args from pg_proc
       where proname = 'save_customer_with_billing_plan'`,
    );
    expect(rows).toHaveLength(1);
    expect(rows[0]!.args).toContain("p_sealed");
    expect(rows[0]!.args).not.toContain("p_name");
  });
});

describe("salvar paciente", () => {
  const save = (user: string, id: string, isNew: boolean) =>
    queryAs<{ id: string }>(
      db,
      user,
      `select id from public.save_customer_with_billing_plan(
         $1, $2, $3, 'PACKAGE', 400, 'TOTAL', 4, '2026-01-10')`,
      [id, isNew, SEALED],
    );

  it("cria com o id sorteado no navegador e depois altera o mesmo", async () => {
    const id = crypto.randomUUID();
    expect(await save(ANA, id, true)).toEqual([{ id }]);
    expect(await save(ANA, id, false)).toEqual([{ id }]);
    expect(
      await queryAs(db, ANA, "select id from public.billing_plans where customer_id = $1", [id]),
    ).toHaveLength(1);
  });

  it("não cria por cima de um paciente que existe, nem de outra conta", async () => {
    const id = crypto.randomUUID();
    await save(ANA, id, true);
    await expect(save(ANA, id, true)).rejects.toMatchObject({ code: "23505" });
    await expect(save(BIA, id, true)).rejects.toMatchObject({ code: "23505" });
  });

  it("não altera quem não existe", async () => {
    await expect(save(ANA, crypto.randomUUID(), false)).rejects.toThrow("customer not found");
  });
});

describe("passagem para o cofre", () => {
  it("se recusa a rodar enquanto houver paciente com texto aberto, e não apaga nada", async () => {
    const old = await createDatabase("panel", { before: VAULT_MIGRATION });
    await old.query("insert into public.customers (owner_id, name) values ($1, 'Paciente Exemplo')", [ANA]);

    await expect(applyMigrations(old)).rejects.toThrow("texto aberto");
    expect((await old.query("select name from public.customers")).rows).toEqual([
      { name: "Paciente Exemplo" },
    ]);

    await old.query("delete from public.customers");
    await applyMigrations(old);
    await old.close();
  });

  it("pode ser repetida com dados cifrados no banco", async () => {
    const before = await queryAs(db, ANA, "select id, sealed from public.customers order by id");
    expect(before.length).toBeGreaterThan(0);

    await applyMigrations(db);
    expect(await queryAs(db, ANA, "select id, sealed from public.customers order by id")).toEqual(before);
  });
});
