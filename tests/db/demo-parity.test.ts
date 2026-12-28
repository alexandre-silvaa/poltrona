import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import type { DemoStore } from "@/features/demo/demo.store";
import { planPayments } from "@/features/payments/repository/payment.demo.repository";
import { ANA, createDatabase, generate, listPayments, queryAs, saveCustomer } from "./database";

let db: PGlite;

beforeAll(async () => {
  db = await createDatabase();
  return () => db.close();
});

// A demonstração repete em TypeScript a regra que vive no banco. Se uma mudar sem a outra, falha aqui.
describe("a demonstração cobra como o banco", () => {
  it.each([
    { startDate: "2026-01-10", month: "2026-03-01" },
    { startDate: "2026-01-31", month: "2026-02-01" },
    { startDate: "2026-03-20", month: "2026-03-01" },
    { startDate: "2026-05-01", month: "2026-03-01" },
    { amountMode: "PER_OCCURRENCE" as const, amount: 150, startDate: "2026-01-10", month: "2026-03-01" },
    { type: "SINGLE" as const, startDate: "2026-01-10", month: "2026-03-01" },
  ])("%o", async ({ month, ...input }) => {
    const { planId } = await saveCustomer(db, ANA, input);
    await generate(db, ANA, planId, month);
    const [plan] = await queryAs<DemoStore["plans"][number]>(
      db,
      ANA,
      "select * from public.billing_plans where id = $1",
      [planId],
    );
    const expected = await listPayments(db, ANA, planId);
    const actual = planPayments({ ...plan, amount: Number(plan.amount) }, month);

    expect(actual.map((p) => [p.due_date, p.amount])).toEqual(
      expected.map((p) => [p.due_date, Number(p.amount)]),
    );
  });
});
