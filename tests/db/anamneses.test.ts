import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { ANA, applyMigrations, BIA, createDatabase, queryAs, saveCustomer, SEALED } from "./database";

let db: PGlite;
let customerId: string;

const sealedAs = (letter: string) => SEALED.replaceAll("B", letter);
const write = (user: string, customer = customerId, sealed = SEALED, owner = user) =>
  queryAs(db, user, "insert into public.customer_anamneses (customer_id, owner_id, sealed) values ($1, $2, $3)", [
    customer,
    owner,
    sealed,
  ]);
const change = (user: string, version: number, sealed: string) =>
  queryAs<{ version: number }>(
    db,
    user,
    `update public.customer_anamneses set sealed = $1, finished_at = now()
      where customer_id = $2 and version = $3 returning version`,
    [sealed, customerId, version],
  );
const read = (user: string) =>
  queryAs<{ sealed: string; version: number; finished_at: Date | null }>(
    db,
    user,
    "select * from public.customer_anamneses",
  );

beforeEach(async () => {
  db = await createDatabase();
  ({ customerId } = await saveCustomer(db, ANA));
  return () => db.close();
});

describe("anamnese", () => {
  it("não é vista, criada nem alterada por outra conta", async () => {
    await write(ANA);
    expect(await read(ANA)).toHaveLength(1);
    expect(await read(BIA)).toEqual([]);
    expect(await change(BIA, 1, sealedAs("C"))).toEqual([]);
    const other = await saveCustomer(db, BIA);
    await expect(write(ANA, other.customerId)).rejects.toThrow("row-level security");
    await expect(write(BIA, other.customerId, SEALED, ANA)).rejects.toThrow("row-level security");
  });

  it("não muda de paciente, de dono nem é apagada", async () => {
    await write(ANA);
    for (const sql of [
      `update public.customer_anamneses set customer_id = '${(await saveCustomer(db, ANA)).customerId}'`,
      `update public.customer_anamneses set owner_id = '${BIA}'`,
      "update public.customer_anamneses set version = 9",
      "delete from public.customer_anamneses",
    ]) {
      await expect(queryAs(db, ANA, sql)).rejects.toThrow("permission denied");
    }
  });

  it("não atende quem não entrou", async () => {
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select * from public.customer_anamneses");
      }),
    ).rejects.toThrow("permission denied");
  });

  it("recusa texto aberto e uma segunda para o mesmo paciente", async () => {
    await expect(write(ANA, customerId, "Queixa principal")).rejects.toMatchObject({ code: "23514" });
    await write(ANA);
    await expect(write(ANA)).rejects.toMatchObject({ code: "23505" });
  });

  it("só aceita quem partiu da versão atual", async () => {
    await write(ANA);
    expect(await change(ANA, 1, sealedAs("C"))).toEqual([{ version: 2 }]);
    expect(await change(ANA, 1, sealedAs("D"))).toEqual([]);
    expect((await read(ANA))[0]).toMatchObject({ version: 2, sealed: sealedAs("C") });
  });

  it("depois de salva pela pessoa, não volta a rascunho", async () => {
    await write(ANA);
    await change(ANA, 1, sealedAs("C"));
    await queryAs(db, ANA, "update public.customer_anamneses set finished_at = null");
    expect((await read(ANA))[0]!.finished_at).not.toBeNull();
  });

  it("a migration pode ser repetida", async () => {
    await write(ANA);
    await applyMigrations(db);
    expect(await read(ANA)).toHaveLength(1);
    const { rows } = await db.query("select 1 from pg_proc where proname = 'restore_backup'");
    expect(rows).toHaveLength(1);
  });
});

describe("excluir sessão", () => {
  const addSession = async (user = ANA, customer = customerId) =>
    (
      await queryAs<{ id: string }>(
        db,
        user,
        `insert into public.appointments (customer_id, session_date, start_time, status)
         values ($1, '2026-12-29', '14:00', 'DONE') returning id`,
        [customer],
      )
    )[0]!.id;
  const setStatus = (user: string, id: string, status: string) =>
    queryAs(db, user, "update public.appointments set status = $2 where id = $1 returning id", [id, status]);
  const statusOf = async (id: string) =>
    (await queryAs<{ status: string }>(db, ANA, "select status from public.appointments where id = $1", [id]))[0]!
      .status;
  const remove = (user: string, id: string) =>
    queryAs(db, user, "delete from public.appointments where id = $1 returning id", [id]);
  const writeNote = (id: string) =>
    queryAs(db, ANA, "insert into public.session_notes (appointment_id, sealed) values ($1, $2)", [id, SEALED]);

  it("apaga a avulsa sem evolução, e só a da própria conta", async () => {
    const id = await addSession();
    expect(await remove(BIA, id)).toEqual([]);
    expect(await remove(ANA, id)).toHaveLength(1);
  });

  it("não apaga a que tem evolução", async () => {
    const id = await addSession();
    await writeNote(id);
    await expect(remove(ANA, id)).rejects.toMatchObject({ code: "23503" });
    expect(await statusOf(id)).toBe("DONE");
  });

  it("a marca de excluída é aceita sem evolução, e só pela própria conta", async () => {
    const id = await addSession();
    expect(await setStatus(BIA, id, "DELETED")).toEqual([]);
    expect(await setStatus(ANA, id, "DELETED")).toHaveLength(1);
    expect(await statusOf(id)).toBe("DELETED");
  });

  it("a marca de excluída é recusada com evolução, mesmo em rascunho, e o resto continua mudando", async () => {
    const id = await addSession();
    await writeNote(id);
    await expect(setStatus(ANA, id, "DELETED")).rejects.toMatchObject({ code: "PL004" });
    expect(await setStatus(ANA, id, "CANCELED")).toHaveLength(1);
  });

  it("escrever a evolução de uma que outro aparelho excluiu a traz de volta", async () => {
    const id = await addSession();
    await setStatus(ANA, id, "DELETED");
    await writeNote(id);
    expect(await statusOf(id)).toBe("DONE");
  });
});
