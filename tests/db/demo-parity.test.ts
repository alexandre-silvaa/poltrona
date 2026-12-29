import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { createDemoStore, type DemoStore } from "@/features/demo/demo.store";
import { planPayments } from "@/features/payments/repository/payment.demo.repository";
import { createDemoScheduleRepository } from "@/features/schedule/repository/schedule.demo.repository";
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

describe("a demonstração muda o horário fixo como o banco", () => {
  it.each([
    { name: "sem fim", end: null, lastDate: "2027-01-04", startDate: "2027-01-07" },
    { name: "com fim marcado, que o novo herda", end: "2027-03-30", lastDate: "2027-01-04", startDate: "2027-01-07" },
    { name: "que já tinha acabado", end: "2027-01-04", lastDate: "2027-01-04", startDate: "2027-01-07" },
    { name: "antes de começar", end: null, lastDate: "2026-12-20", startDate: "2026-12-30" },
  ])("$name", async ({ end, lastDate, startDate }) => {
    const { customerId } = await saveCustomer(db, ANA);
    const [slot] = await queryAs<DemoStore["slots"][number]>(
      db,
      ANA,
      `insert into public.weekly_slots (customer_id, start_time, start_date, end_date)
       values ($1, '14:00', '2026-12-29', $2) returning *`,
      [customerId, end],
    );
    const store: DemoStore = { ...createDemoStore("2026-12-29"), slots: [{ ...slot!, start_time: "14:00" }] };
    const change = { lastDate, startDate, startTime: "09:30" };

    const code = (error: { code?: string }) => error.code;
    const inDatabase = await queryAs(db, ANA, "select public.change_weekly_slot($1, $2, $3, $4)", [
      slot!.id,
      lastDate,
      startDate,
      change.startTime,
    ]).then(() => "mudou", code);
    const inDemo = await createDemoScheduleRepository(store)
      .changeSlot(slot!.id, change)
      .then(() => "mudou", code);
    expect(inDemo).toBe(inDatabase);

    const rows = await queryAs<DemoStore["slots"][number]>(
      db,
      ANA,
      `select customer_id, left(start_time::text, 5) as start_time, start_date, end_date
         from public.weekly_slots where customer_id = $1 order by start_time desc`,
      [customerId],
    );
    expect(
      store.slots.map(({ customer_id, start_time, start_date, end_date }) => ({
        customer_id,
        start_time,
        start_date,
        end_date,
      })),
    ).toEqual(rows);
  });
});
