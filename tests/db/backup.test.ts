import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  ANAMNESIS_COLUMNS,
  APPOINTMENT_COLUMNS,
  CUSTOMER_COLUMNS,
  NOTE_COLUMNS,
  NOTE_VERSION_COLUMNS,
  PAYMENT_COLUMNS,
  PLAN_COLUMNS,
  SLOT_COLUMNS,
} from "../../src/features/backup/lib/backup-content";
import { ANA, applyMigrations, BIA, createDatabase, generate, queryAs, saveCustomer, SEALED } from "./database";

let db: PGlite;

beforeEach(async () => {
  db = await createDatabase();
  return () => db.close();
});

type Row = Record<string, unknown>;

const id = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const customer = (change: Row = {}): Row => ({
  id: id(1),
  sealed: SEALED,
  is_active: false,
  created_at: "2025-03-01T10:00:00Z",
  ...change,
});
const plan = (change: Row = {}): Row => ({
  id: id(2),
  customer_id: id(1),
  type: "PACKAGE",
  amount: 400.1,
  amount_mode: "TOTAL",
  occurrences_per_month: 4,
  start_date: "2026-01-10",
  end_date: null,
  is_active: true,
  created_at: "2025-03-01T10:00:00Z",
  ...change,
});
const payment = (change: Row = {}): Row => ({
  id: id(3),
  customer_id: id(1),
  billing_plan_id: id(2),
  amount: 100.03,
  due_date: "2026-02-10",
  paid_at: "2026-02-11T15:00:00Z",
  status: "PAID",
  payment_method: "PIX",
  reference_month: "2026-02-01",
  sequence: 1,
  sealed: SEALED,
  created_at: "2026-02-01T10:00:00Z",
  ...change,
});

const slot = (change: Row = {}): Row => ({
  id: id(5),
  customer_id: id(1),
  start_time: "14:30:00",
  start_date: "2026-01-13",
  end_date: "2026-06-30",
  created_at: "2026-01-10T10:00:00Z",
  ...change,
});
const appointment = (change: Row = {}): Row => ({
  id: id(6),
  customer_id: id(1),
  weekly_slot_id: id(5),
  slot_date: "2026-01-20",
  session_date: "2026-01-21",
  start_time: "09:00:00",
  status: "DONE",
  created_at: "2026-01-10T10:00:00Z",
  ...change,
});

const note = (change: Row = {}): Row => ({
  appointment_id: id(6),
  sealed: SEALED,
  version: 3,
  finished_at: "2026-01-21T11:00:00Z",
  saved_at: "2026-01-22T09:00:00Z",
  created_at: "2026-01-21T10:00:00Z",
  ...change,
});
const noteVersion = (change: Row = {}): Row => ({
  appointment_id: id(6),
  version: 2,
  sealed: SEALED.replaceAll("B", "C"),
  saved_at: "2026-01-21T11:00:00Z",
  ...change,
});

const anamnesis = (change: Row = {}): Row => ({
  customer_id: id(1),
  sealed: SEALED,
  version: 4,
  finished_at: "2026-01-12T11:00:00Z",
  saved_at: "2026-01-13T09:00:00Z",
  created_at: "2026-01-12T10:00:00Z",
  ...change,
});

const restore = (
  user: string,
  customers = [customer()],
  plans = [plan()],
  payments = [payment()],
  slots = [slot()],
  appointments = [appointment()],
  profile: string | null = null,
  notes = [note()],
  noteVersions = [noteVersion()],
  anamneses = [anamnesis()],
) =>
  queryAs<{ restored: number }>(
    db,
    user,
    "select public.restore_backup($1, $2, $3, $4, $5, $6, $7, $8, $9) as restored",
    [
      ...[customers, plans, payments, slots, appointments].map((rows) => JSON.stringify(rows)),
      profile,
      JSON.stringify(notes),
      JSON.stringify(noteVersions),
      JSON.stringify(anamneses),
    ],
  );

/** Do paciente ao perfil, como estão. */
const KEEP = [undefined, undefined, undefined, undefined, undefined, undefined] as const;

const count = async (user: string, table: string) =>
  (await queryAs<{ n: number }>(db, user, `select count(*)::int as n from public.${table}`))[0]!.n;

describe("restaurar uma cópia", () => {
  it("devolve tudo como estava", async () => {
    expect(await restore(ANA)).toEqual([{ restored: 1 }]);

    const same = (table: string, row: Row, key = "id") =>
      queryAs<Row>(db, ANA, `select * from public.${table} where ${key} = $1`, [row[key]]).then(([saved]) => {
        const text = (value: unknown) => (value instanceof Date ? value.toISOString() : value);
        for (const [key, value] of Object.entries(row)) {
          const actual = text(saved![key]);
          if (key === "amount") expect(Number(actual)).toBe(value);
          else if (key.endsWith("_at")) expect(actual).toBe(new Date(value as string).toISOString());
          else expect(actual, `${table}.${key}`).toEqual(value);
        }
        expect(saved!.owner_id).toBe(ANA);
      });

    await same("customers", customer());
    await same("billing_plans", plan());
    await same("payments", payment());
    await same("weekly_slots", slot());
    await same("appointments", appointment());
    await same("session_notes", note(), "appointment_id");
    await same("session_note_versions", noteVersion(), "appointment_id");
    await same("customer_anamneses", anamnesis(), "customer_id");
  });

  it("o site e as cópias da versão anterior, sem agenda, continuam funcionando", async () => {
    const sql =
      "select public.restore_backup(p_customers => $1, p_plans => $2, p_payments => $3) as restored";
    const params = [[customer()], [plan()], [payment()]].map((rows) => JSON.stringify(rows));
    expect(await queryAs(db, ANA, sql, params)).toEqual([{ restored: 1 }]);
    expect(await count(ANA, "payments")).toBe(1);
    expect(await count(ANA, "weekly_slots")).toBe(0);
  });

  it("o site da 0.7.0, sem evoluções, continua funcionando", async () => {
    const sql = `select public.restore_backup(p_customers => $1, p_plans => $2, p_payments => $3,
      p_slots => $4, p_appointments => $5, p_profile_sealed => $6) as restored`;
    const params = [[customer()], [plan()], [payment()], [slot()], [appointment()]].map((rows) => JSON.stringify(rows));
    expect(await queryAs(db, ANA, sql, [...params, SEALED])).toEqual([{ restored: 1 }]);
    expect(await count(ANA, "session_notes")).toBe(0);
  });

  it("traz o perfil, mas não troca o que a conta já tem", async () => {
    const profiles = (user: string) =>
      queryAs<Row>(db, user, "select owner_id, sealed from public.professional_profiles");
    const restoreProfile = (user: string) =>
      restore(user, undefined, undefined, undefined, undefined, undefined, SEALED);

    await restoreProfile(ANA);
    expect(await profiles(ANA)).toEqual([{ owner_id: ANA, sealed: SEALED }]);

    const mine = SEALED.replaceAll("B", "C");
    await queryAs(db, BIA, "insert into public.professional_profiles (sealed) values ($1)", [mine]);
    // Outros ids: os da primeira já existem.
    await queryAs(db, BIA, "select public.restore_backup('[]', '[]', '[]', p_profile_sealed => $1)", [SEALED]);
    expect(await profiles(BIA)).toEqual([{ owner_id: BIA, sealed: mine }]);
  });

  it("gerar o mês de novo depois de restaurar não duplica", async () => {
    await restore(ANA, [customer({ is_active: true })], [plan({ type: "MONTHLY" })]);
    const created = await generate(db, ANA, id(2), "2026-02-01");
    // Quatro sessões no mês; a primeira veio na cópia.
    expect(created).toBe(3);
    expect(await generate(db, ANA, id(2), "2026-02-01")).toBe(0);
  });

  it("recusa conta que já tem paciente, e a segunda tentativa", async () => {
    await saveCustomer(db, BIA);
    await expect(restore(BIA)).rejects.toMatchObject({ code: "55000" });
    expect(await count(BIA, "customers")).toBe(1);

    await restore(ANA);
    await expect(restore(ANA)).rejects.toMatchObject({ code: "55000" });
    expect(await count(ANA, "payments")).toBe(1);
  });

  it.each<[string, Parameters<typeof restore>]>([
    ["texto aberto", [ANA, [customer({ sealed: "Marina" })]]],
    ["observação aberta", [ANA, undefined, undefined, [payment({ sealed: "pagou" })]]],
    ["situação inventada", [ANA, undefined, undefined, [payment({ status: "OUTRO" })]]],
    ["valor negativo", [ANA, undefined, undefined, [payment({ amount: -1 })]]],
    ["tipo de plano inventado", [ANA, undefined, [plan({ type: "OUTRO" })]]],
    ["cobrança sem paciente", [ANA, undefined, undefined, [payment({ customer_id: id(9) })]]],
    ["cobrança repetida", [ANA, undefined, undefined, [payment(), payment({ id: id(4) })]]],
    ["horário quebrado", [ANA, undefined, undefined, undefined, [slot({ start_time: "14:15" })]]],
    ["sessão sem paciente", [ANA, undefined, undefined, undefined, undefined, [appointment({ customer_id: id(9) })]]],
    ["situação de sessão inventada", [ANA, undefined, undefined, undefined, undefined, [appointment({ status: "X" })]]],
    ["perfil em texto aberto", [ANA, undefined, undefined, undefined, undefined, undefined, "Clara Exemplo"]],
    ["evolução em texto aberto", [ANA, ...KEEP, [note({ sealed: "Paciente relatou" })]]],
    ["evolução sem sessão", [ANA, ...KEEP, [note({ appointment_id: id(9) })]]],
    ["versão anterior sem evolução", [ANA, ...KEEP, []]],
    ["anamnese em texto aberto", [ANA, ...KEEP, undefined, undefined, [anamnesis({ sealed: "Queixa" })]]],
    ["anamnese sem paciente", [ANA, ...KEEP, undefined, undefined, [anamnesis({ customer_id: id(9) })]]],
  ])("com %s, desfaz tudo", async (_, args) => {
    await expect(restore(...args)).rejects.toBeDefined();
    const tables = ["customers", "billing_plans", "payments", "weekly_slots", "appointments"];
    for (const table of [...tables, "professional_profiles", "session_notes", "session_note_versions", "customer_anamneses"]) {
      expect(await count(ANA, table)).toBe(0);
    }
  });

  it("o dono é quem chama, mesmo que o arquivo diga outro", async () => {
    await restore(ANA, [customer({ owner_id: BIA })], [plan({ owner_id: BIA })], [payment({ owner_id: BIA })]);
    expect(await count(ANA, "customers")).toBe(1);
    expect(await count(BIA, "customers")).toBe(0);
  });

  it("não liga nada a paciente ou plano de outra conta", async () => {
    const other = await saveCustomer(db, BIA);
    await expect(restore(ANA, undefined, [plan({ customer_id: other.customerId })])).rejects.toThrow(
      "row-level security",
    );
    await expect(
      restore(ANA, undefined, undefined, [payment({ billing_plan_id: other.planId })]),
    ).rejects.toThrow("row-level security");
    await expect(
      restore(ANA, undefined, undefined, undefined, [slot({ customer_id: other.customerId })]),
    ).rejects.toThrow("row-level security");

    const [theirs] = await queryAs<{ id: string }>(
      db,
      BIA,
      `insert into public.appointments (customer_id, session_date, start_time)
       values ($1, '2026-01-21', '09:00') returning id`,
      [other.customerId],
    );
    await expect(restore(ANA, ...KEEP, [note({ appointment_id: theirs!.id })], [])).rejects.toThrow(
      "row-level security",
    );
  });

  it("não atende quem não entrou", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select public.restore_backup('[]', '[]', '[]')");
      }),
    ).rejects.toThrow("permission denied");
  });
});

describe("data da última cópia", () => {
  const mark = (user: string, at: string, owner = user) =>
    queryAs(
      db,
      user,
      `insert into public.backup_status (owner_id, last_backup_at) values ($1, $2)
       on conflict (owner_id) do update set last_backup_at = excluded.last_backup_at`,
      [owner, at],
    );

  it("guarda só a mais recente, uma por conta, sem mostrar a de outra", async () => {
    await mark(ANA, "2026-01-01T00:00:00Z");
    await mark(ANA, "2026-02-01T00:00:00Z");
    const rows = await queryAs<{ last_backup_at: Date }>(db, ANA, "select last_backup_at from public.backup_status");
    expect(rows.map((row) => row.last_backup_at.toISOString())).toEqual(["2026-02-01T00:00:00.000Z"]);
    expect(await count(BIA, "backup_status")).toBe(0);
    await expect(mark(BIA, "2026-03-01T00:00:00Z", ANA)).rejects.toThrow("row-level security");
  });

  it("a migration pode ser repetida", async () => {
    await restore(ANA);
    await mark(ANA, "2026-01-01T00:00:00Z");
    await applyMigrations(db);
    expect(await count(ANA, "customers")).toBe(1);
    expect(await count(ANA, "backup_status")).toBe(1);
  });
});

describe("nada fica de fora da cópia", () => {
  const columnsOf = async (table: string) =>
    (
      await db.query<{ column_name: string }>(
        "select column_name from information_schema.columns where table_schema = 'public' and table_name = $1",
        [table],
      )
    ).rows.map((row) => row.column_name);

  it.each<[string, readonly string[]]>([
    ["customers", CUSTOMER_COLUMNS],
    ["billing_plans", PLAN_COLUMNS],
    ["payments", PAYMENT_COLUMNS],
    ["weekly_slots", SLOT_COLUMNS],
    ["appointments", APPOINTMENT_COLUMNS],
    ["professional_profiles", []],
    ["session_notes", NOTE_COLUMNS],
    ["session_note_versions", NOTE_VERSION_COLUMNS],
    ["customer_anamneses", ANAMNESIS_COLUMNS],
  ])("toda coluna de %s vai na cópia", async (table, copied) => {
    // O dono é a conta que restaura, a cifra é refeita e a data de alteração é do banco.
    const rebuilt = ["owner_id", "updated_at", "sealed"];
    const columns = (await columnsOf(table)).filter((column) => !rebuilt.includes(column));
    expect(columns.sort()).toEqual([...copied].sort());
  });

  it("toda tabela é copiada ou tem motivo para não ser", async () => {
    const copied = [
      "customers",
      "billing_plans",
      "payments",
      "weekly_slots",
      "appointments",
      "professional_profiles",
      "session_notes",
      "session_note_versions",
      "customer_anamneses",
    ];
    const leftOut = [
      "backup_status", // só a data do último arquivo
      "profiles", // nome de quem usa, refeito no cadastro
      "vault_devices", // o segredo de cada aparelho não sai dele
      "vault_keys", // vai no arquivo, já embrulhada
    ];
    const { rows } = await db.query<{ tablename: string }>(
      "select tablename from pg_tables where schemaname = 'public'",
    );
    expect(rows.map((row) => row.tablename).filter((name) => ![...copied, ...leftOut].includes(name))).toEqual([]);
  });
});
