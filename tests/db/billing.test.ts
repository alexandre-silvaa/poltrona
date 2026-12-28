import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { ANA, createDatabase, generate, listPayments, queryAs, saveCustomer } from "./database";

let db: PGlite;

beforeEach(async () => {
  db = await createDatabase();
  return () => db.close();
});

describe("geração de cobranças", () => {
  it("cria uma cobrança com o valor total do pacote", async () => {
    const { planId } = await saveCustomer(db, ANA, { amount: 400 });

    expect(await generate(db, ANA, planId, "2026-03-01")).toBe(1);
    expect(await listPayments(db, ANA, planId)).toEqual([
      { due_date: "2026-03-10", amount: "400.00", status: "PENDING" },
    ]);
  });

  it("não duplica ao gerar o mesmo mês de novo", async () => {
    const { planId } = await saveCustomer(db, ANA);
    await generate(db, ANA, planId, "2026-03-01");

    expect(await generate(db, ANA, planId, "2026-03-20")).toBe(0);
    expect(await listPayments(db, ANA, planId)).toHaveLength(1);
  });

  it("não recria uma cobrança cancelada", async () => {
    const { planId } = await saveCustomer(db, ANA);
    await generate(db, ANA, planId, "2026-03-01");
    await queryAs(db, ANA, "update public.payments set status = 'CANCELED'");

    expect(await generate(db, ANA, planId, "2026-03-01")).toBe(0);
    expect(await listPayments(db, ANA, planId)).toMatchObject([{ status: "CANCELED" }]);
  });

  it("vence no último dia quando o mês é mais curto", async () => {
    const { planId } = await saveCustomer(db, ANA, { startDate: "2026-01-31" });
    await generate(db, ANA, planId, "2026-02-01");

    expect(await listPayments(db, ANA, planId)).toMatchObject([{ due_date: "2026-02-28" }]);
  });

  it("não gera antes do início do plano", async () => {
    const { planId } = await saveCustomer(db, ANA, { startDate: "2026-05-10" });

    expect(await generate(db, ANA, planId, "2026-04-01")).toBe(0);
  });

  it("não gera cobrança para sessão avulsa", async () => {
    const { planId } = await saveCustomer(db, ANA, { type: "SINGLE", occurrences: null });

    expect(await generate(db, ANA, planId, "2026-03-01")).toBe(0);
  });

  it("divide o valor mensal sem perder centavos", async () => {
    // Formato antigo (MONTHLY), que a função do banco ainda aceita.
    const { planId } = await saveCustomer(db, ANA, {
      type: "MONTHLY",
      amount: 100,
      occurrences: 3,
      startDate: "2026-01-05",
    });
    await generate(db, ANA, planId, "2026-03-01");

    const amounts = (await listPayments(db, ANA, planId)).map((payment) => payment.amount);
    expect(amounts).toEqual(["33.33", "33.33", "33.34"]);
  });

  it("gera o mês inteiro só para pacientes ativos", async () => {
    await saveCustomer(db, ANA);
    const inactive = await saveCustomer(db, ANA);
    await queryAs(db, ANA, "update public.customers set is_active = false where id = $1", [
      inactive.customerId,
    ]);

    const [{ created }] = await queryAs<{ created: number }>(
      db,
      ANA,
      "select public.generate_month_payments('2026-03-01') as created",
    );
    expect(created).toBe(1);
    expect(await listPayments(db, ANA, inactive.planId)).toEqual([]);
  });
});

describe("resumo de pagamentos", () => {
  it("separa recebido, pendente e atrasado, e ignora cancelado", async () => {
    const { customerId } = await saveCustomer(db, ANA);
    await queryAs(
      db,
      ANA,
      `insert into public.payments (customer_id, amount, due_date, status, paid_at) values
         ($1, 10, '2026-03-01', 'PAID', '2026-03-02T15:00:00Z'),
         ($1, 20, '2026-02-01', 'PAID', '2026-02-02T15:00:00Z'),
         ($1, 30, '2026-03-14', 'PENDING', null),
         ($1, 40, '2026-03-15', 'PENDING', null),
         ($1, 50, '2026-03-01', 'CANCELED', null)`,
      [customerId],
    );

    // Hoje é 15/03: o que vence hoje ainda não está atrasado.
    const [summary] = await queryAs(
      db,
      ANA,
      `select received_total::float, pending_total::float, overdue_total::float
         from public.get_payment_summary('2026-03-15', '2026-03-01', '2026-03-31')`,
    );
    expect(summary).toEqual({ received_total: 10, pending_total: 40, overdue_total: 30 });
  });
});
