import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { ANA, BIA, createDatabase, generate, queryAs, saveCustomer } from "./database";

let db: PGlite;
let customerId: string;
let planId: string;

beforeAll(async () => {
  db = await createDatabase();
  ({ customerId, planId } = await saveCustomer(db, ANA));
  await generate(db, ANA, planId, "2026-03-01");
  return () => db.close();
});

describe("isolamento entre usuários", () => {
  it.each(["customers", "billing_plans", "payments"])("não mostra %s de outra conta", async (table) => {
    expect(await queryAs(db, ANA, `select id from public.${table}`)).toHaveLength(1);
    expect(await queryAs(db, BIA, `select id from public.${table}`)).toEqual([]);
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
           $1, 'Invasão', '', '', '', 'PACKAGE', 1, 'TOTAL', 1, '2026-01-01')`,
        [customerId],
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
      queryAs(db, BIA, "insert into public.customers (owner_id, name) values ($1, 'X')", [ANA]),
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

  // Falha conhecida: a policy confere o paciente, mas não o plano. Quem souber o id do plano
  // de outra conta ocupa a posição do mês e impede a cobrança verdadeira de ser gerada.
  it.fails("não usa plano de outra conta numa cobrança", async () => {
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
});
