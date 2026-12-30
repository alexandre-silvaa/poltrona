import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { ANA, applyMigrations, BIA, createDatabase, queryAs, saveCustomer } from "./database";

let db: PGlite;
let customerId: string;
let slotId: string;

type Row = Record<string, unknown>;

/** 29/12/2026 é uma terça. */
const addSlot = async (user: string, customer: string, change: Row = {}) => {
  const row = { start_time: "14:00", start_date: "2026-12-29", end_date: null, ...change };
  const [slot] = await queryAs<{ id: string }>(
    db,
    user,
    `insert into public.weekly_slots (customer_id, start_time, start_date, end_date)
     values ($1, $2, $3, $4) returning id`,
    [customer, row.start_time, row.start_date, row.end_date],
  );
  return slot!.id;
};

const addAppointment = (user: string, change: Row = {}) => {
  const row = {
    customer_id: customerId,
    weekly_slot_id: slotId,
    slot_date: "2026-12-29",
    session_date: "2026-12-29",
    start_time: "14:00",
    status: "SCHEDULED",
    ...change,
  };
  return queryAs<{ id: string }>(
    db,
    user,
    `insert into public.appointments
       (customer_id, weekly_slot_id, slot_date, session_date, start_time, status)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [row.customer_id, row.weekly_slot_id, row.slot_date, row.session_date, row.start_time, row.status],
  );
};

const change = (user: string, id: string, lastDate = "2027-01-04", startDate = "2027-01-07", time = "09:30") =>
  queryAs<Row>(db, user, "select * from public.change_weekly_slot($1, $2, $3, $4)", [id, lastDate, startDate, time]);

const slotsOf = (user: string) =>
  queryAs<Row>(
    db,
    user,
    `select customer_id, start_time::text, start_date, end_date
       from public.weekly_slots order by start_date, start_time`,
  );

beforeEach(async () => {
  db = await createDatabase();
  ({ customerId } = await saveCustomer(db, ANA));
  slotId = await addSlot(ANA, customerId);
  return () => db.close();
});

describe("agenda isolada por conta", () => {
  it("não mostra nem altera a de outra conta", async () => {
    await addAppointment(ANA);
    for (const table of ["weekly_slots", "appointments"]) {
      expect(await queryAs(db, ANA, `select id from public.${table}`)).toHaveLength(1);
      expect(await queryAs(db, BIA, `select id from public.${table}`)).toEqual([]);
      expect(await queryAs(db, BIA, `update public.${table} set start_time = '08:00' returning id`)).toEqual([]);
    }
  });

  it("não apaga horário fixo, nem a sessão que veio dele", async () => {
    await addAppointment(ANA);
    await expect(queryAs(db, ANA, "delete from public.weekly_slots")).rejects.toThrow("permission denied");
    expect(await queryAs(db, ANA, "delete from public.appointments returning id")).toEqual([]);
  });

  it("não liga a paciente de outra conta, ao criar ou alterar", async () => {
    const other = await saveCustomer(db, BIA);
    await expect(addSlot(ANA, other.customerId)).rejects.toThrow("row-level security");
    await expect(
      addAppointment(ANA, { customer_id: other.customerId, weekly_slot_id: null, slot_date: null }),
    ).rejects.toThrow("row-level security");
    await expect(
      queryAs(db, ANA, "update public.weekly_slots set customer_id = $1", [other.customerId]),
    ).rejects.toThrow("row-level security");
  });

  it("não usa horário fixo de outra conta nem de outro paciente", async () => {
    const other = await saveCustomer(db, BIA);
    await expect(addAppointment(BIA, { customer_id: other.customerId })).rejects.toThrow("row-level security");
    const second = await saveCustomer(db, ANA);
    await expect(addAppointment(ANA, { customer_id: second.customerId })).rejects.toThrow("row-level security");
  });

  it("não cria em nome de outra pessoa", async () => {
    await expect(
      queryAs(
        db,
        BIA,
        "insert into public.weekly_slots (owner_id, customer_id, start_time, start_date) values ($1, $2, '10:00', '2026-12-29')",
        [ANA, customerId],
      ),
    ).rejects.toThrow("row-level security");
  });

  it("não atende quem não entrou", async () => {
    for (const sql of [
      "select id from public.weekly_slots",
      "select id from public.appointments",
      "select public.change_weekly_slot(gen_random_uuid(), '2026-12-29', '2026-12-30', '10:00')",
    ]) {
      await expect(
        db.transaction(async (tx) => {
          await tx.exec("set local role anon");
          await tx.query(sql);
        }),
      ).rejects.toThrow("permission denied");
    }
  });
});

describe("o que o banco aceita", () => {
  it.each(["14:15", "14:30:20", "23:30"])("recusa começar às %s", async (start_time) => {
    await expect(addSlot(ANA, customerId, { start_time })).rejects.toThrow("check constraint");
    await expect(
      addAppointment(ANA, { weekly_slot_id: null, slot_date: null, start_time }),
    ).rejects.toThrow("check constraint");
  });

  it.each(["00:00", "14:30", "23:00"])("aceita começar às %s", async (start_time) => {
    expect(await addSlot(ANA, customerId, { start_time })).toBeTruthy();
  });

  it("recusa situação inventada", async () => {
    await expect(addAppointment(ANA, { status: "OUTRA" })).rejects.toThrow("check constraint");
  });

  it("horário fixo e dia original andam juntos", async () => {
    await expect(addAppointment(ANA, { slot_date: null })).rejects.toThrow("check constraint");
    await expect(addAppointment(ANA, { weekly_slot_id: null })).rejects.toThrow("check constraint");
  });

  it("a mesma sessão não vira duas linhas, mas avulsas podem coincidir", async () => {
    await addAppointment(ANA);
    await expect(addAppointment(ANA, { status: "DONE" })).rejects.toMatchObject({ code: "23505" });
    const single = { weekly_slot_id: null, slot_date: null };
    await addAppointment(ANA, single);
    expect(await addAppointment(ANA, single)).toHaveLength(1);
  });

  it("gravar de novo a mesma sessão atualiza a que existe", async () => {
    const save = (status: string) =>
      queryAs<Row>(
        db,
        ANA,
        `insert into public.appointments (customer_id, weekly_slot_id, slot_date, session_date, start_time, status)
         values ($1, $2, '2026-12-29', '2026-12-29', '14:00', $3)
         on conflict (weekly_slot_id, slot_date) do update set status = excluded.status
         returning id, status`,
        [customerId, slotId, status],
      );
    const [first] = await save("DONE");
    expect(await save("MISSED")).toEqual([{ id: first!.id, status: "MISSED" }]);
  });
});

describe("mudar o horário fixo", () => {
  it("encerra o antigo e começa o novo", async () => {
    const [created] = await change(ANA, slotId);
    expect(created).toMatchObject({ customer_id: customerId, start_date: "2027-01-07", end_date: null });
    expect(await slotsOf(ANA)).toEqual([
      { customer_id: customerId, start_time: "14:00:00", start_date: "2026-12-29", end_date: "2027-01-04" },
      { customer_id: customerId, start_time: "09:30:00", start_date: "2027-01-07", end_date: null },
    ]);
  });

  it("mantém o fim que já estava combinado", async () => {
    const ending = await addSlot(ANA, customerId, { start_time: "16:00", end_date: "2027-03-30" });
    const [created] = await change(ANA, ending);
    expect(created!.end_date).toBe("2027-03-30");
  });

  it("feito duas vezes, em dois aparelhos, não cria dois", async () => {
    await change(ANA, slotId);
    await expect(change(ANA, slotId)).rejects.toMatchObject({ code: "PL001" });
    expect(await slotsOf(ANA)).toHaveLength(2);
  });

  it("se o novo não puder ser criado, o antigo continua", async () => {
    await expect(change(ANA, slotId, undefined, undefined, "09:15")).rejects.toThrow("check constraint");
    expect(await slotsOf(ANA)).toMatchObject([{ end_date: null }]);
  });

  it("não muda o de outra conta", async () => {
    await expect(change(BIA, slotId)).rejects.toMatchObject({ code: "PL001" });
    expect(await slotsOf(ANA)).toMatchObject([{ end_date: null }]);
  });
});

it("a migration pode ser repetida sem perder a agenda", async () => {
  await addAppointment(ANA);
  await applyMigrations(db);
  expect(await slotsOf(ANA)).toHaveLength(1);
  expect(await queryAs(db, ANA, "select id from public.appointments")).toHaveLength(1);
});
