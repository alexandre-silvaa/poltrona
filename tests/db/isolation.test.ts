import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { ANA, BIA, createDatabase, generate, queryAs, saveCustomer, SEALED } from "./database";

describe.each(["new", "panel"] as const)("isolamento entre usuários (banco: %s)", (origin) => {
  let db: PGlite;
  let customerId: string;
  let planId: string;

  beforeAll(async () => {
    db = await createDatabase(origin);
    ({ customerId, planId } = await saveCustomer(db, ANA));
    await generate(db, ANA, planId, "2026-03-01");
    return () => db.close();
  });

  it.each(["customers", "billing_plans", "payments"])("não mostra %s de outra conta", async (table) => {
    expect(await queryAs(db, ANA, `select id from public.${table}`)).toHaveLength(1);
    expect(await queryAs(db, BIA, `select id from public.${table}`)).toEqual([]);
  });

  it("só tem as regras das migrations, com o RLS ligado", async () => {
    const { rows } = await db.query(
      `select tablename, policyname from pg_policies
       where schemaname = 'public' and policyname <> tablename || '_' || lower(cmd) || '_own'`,
    );
    const { rows: open } = await db.query(
      `select relname from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
    );

    expect(rows).toEqual([]);
    expect(open).toEqual([]);
  });

  it("não apaga cobrança, nem a própria", async () => {
    for (const table of ["payments", "billing_plans", "customers", "profiles"]) {
      await expect(queryAs(db, ANA, `delete from public.${table}`)).rejects.toThrow("permission denied");
    }
    await expect(queryAs(db, ANA, "truncate public.payments")).rejects.toThrow("permission denied");
    expect(await queryAs(db, ANA, "select id from public.payments")).toHaveLength(1);
  });

  it.each(["customers", "billing_plans", "payments", "profiles"])(
    "não deixa visitante sem login ler %s",
    async (table) => {
      await expect(
        db.transaction(async (tx) => {
          await tx.exec("set local role anon");
          await tx.query(`select id from public.${table}`);
        }),
      ).rejects.toThrow("permission denied");
    },
  );

  it.each([
    ["forma de pagamento em texto livre", "payments", "payment_method = 'Pix da mãe da Marina'"],
    ["situação desconhecida", "payments", "status = 'OUTRA'"],
    ["cobrança negativa", "payments", "amount = -1"],
    ["plano negativo", "billing_plans", "amount = -1"],
    ["plano desconhecido", "billing_plans", "type = 'OUTRO'"],
    ["modo de valor desconhecido", "billing_plans", "amount_mode = 'OUTRO'"],
  ])("o banco recusa %s", async (_, table, change) => {
    await expect(queryAs(db, ANA, `update public.${table} set ${change}`)).rejects.toThrow("check constraint");
  });

  it.each(["PIX", "CREDIT_CARD", "DEBIT_CARD", "BANK_TRANSFER", "CASH"])("aceita pagamento em %s", async (method) => {
    const changed = await queryAs(db, ANA, "update public.payments set payment_method = $1 returning id", [method]);
    expect(changed).toHaveLength(1);
  });

  it("não altera dados de outra conta", async () => {
    const changed = await queryAs(
      db,
      BIA,
      "update public.payments set status = 'PAID' returning id",
    );
    expect(changed).toEqual([]);
  });

  it("não edita paciente de outra conta pela função de salvar", async () => {
    await expect(
      queryAs(
        db,
        BIA,
        `select public.save_customer_with_billing_plan(
           $1, false, $2, 'PACKAGE', 1, 'TOTAL', 1, '2026-01-01')`,
        [customerId, SEALED],
      ),
    ).rejects.toThrow("customer not found");
  });

  it("não gera cobrança com plano de outra conta", async () => {
    await expect(generate(db, BIA, planId, "2026-04-01")).rejects.toThrow("billing plan not found");
  });

  it("não cria cobrança para paciente de outra conta", async () => {
    await expect(
      queryAs(
        db,
        BIA,
        "insert into public.payments (customer_id, amount, due_date) values ($1, 1, '2026-03-01')",
        [customerId],
      ),
    ).rejects.toThrow("row-level security");
  });

  it("não cria registro em nome de outra pessoa", async () => {
    await expect(
      queryAs(db, BIA, "insert into public.customers (owner_id, sealed) values ($1, $2)", [ANA, SEALED]),
    ).rejects.toThrow("row-level security");
  });

  it("não soma pagamentos de outra conta no resumo", async () => {
    const [summary] = await queryAs(
      db,
      BIA,
      "select pending_count::int, overdue_count::int from public.get_payment_summary('2026-03-15', '2026-03-01', '2026-03-31')",
    );
    expect(summary).toEqual({ pending_count: 0, overdue_count: 0 });
  });

  it("não deixa visitante sem login chamar as funções", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select public.generate_month_payments('2026-03-01')");
      }),
    ).rejects.toThrow("permission denied");
  });

  it("não usa plano de outra conta numa cobrança", async () => {
    const own = await saveCustomer(db, BIA);
    await expect(
      queryAs(
        db,
        BIA,
        `insert into public.payments
           (customer_id, billing_plan_id, amount, due_date, reference_month, sequence)
         values ($1, $2, 1, '2026-05-01', '2026-05-01', 1)`,
        [own.customerId, planId],
      ),
    ).rejects.toThrow("row-level security");
  });

  it("não troca o plano de uma cobrança pelo de outra conta", async () => {
    const own = await saveCustomer(db, BIA);
    await generate(db, BIA, own.planId, "2026-06-01");
    await expect(
      queryAs(db, BIA, "update public.payments set billing_plan_id = $1 where billing_plan_id = $2", [
        planId,
        own.planId,
      ]),
    ).rejects.toThrow("row-level security");
  });

  it("aceita cobrança avulsa e cobrança do próprio plano", async () => {
    const own = await saveCustomer(db, BIA);
    const insert = `insert into public.payments (customer_id, billing_plan_id, amount, due_date)
                    values ($1, $2, 1, '2026-07-01') returning id`;
    expect(await queryAs(db, BIA, insert, [own.customerId, null])).toHaveLength(1);
    expect(await queryAs(db, BIA, insert, [own.customerId, own.planId])).toHaveLength(1);
  });
});
