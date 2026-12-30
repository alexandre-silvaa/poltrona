import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { ANA, applyMigrations, BIA, createDatabase, queryAs, saveCustomer, SEALED } from "./database";

let db: PGlite;
let session: string;

type Note = { appointment_id: string; sealed: string; version: number; finished_at: Date | null };

const sealedAs = (letter: string) => SEALED.replaceAll("B", letter);

const addSession = async (user: string) => {
  const { customerId } = await saveCustomer(db, user);
  const [row] = await queryAs<{ id: string }>(
    db,
    user,
    `insert into public.appointments (customer_id, session_date, start_time, status)
     values ($1, '2026-12-29', '14:00', 'DONE') returning id`,
    [customerId],
  );
  return row!.id;
};
const write = (user: string, id = session, sealed = SEALED, owner = user) =>
  queryAs(db, user, "insert into public.session_notes (appointment_id, owner_id, sealed) values ($1, $2, $3)", [
    id,
    owner,
    sealed,
  ]);
/** Como o aplicativo grava: só quem partiu da versão atual consegue. */
const change = (user: string, version: number, sealed: string, finishedAt?: string) =>
  queryAs<{ version: number }>(
    db,
    user,
    `update public.session_notes set sealed = $1 ${finishedAt ? `, finished_at = '${finishedAt}'` : ""}
      where appointment_id = $2 and version = $3 returning version`,
    [sealed, session, version],
  );
const read = (user: string) => queryAs<Note>(db, user, "select * from public.session_notes");
const versions = (user: string) =>
  queryAs<{ version: number; sealed: string }>(
    db,
    user,
    "select version, sealed from public.session_note_versions order by version",
  );

beforeEach(async () => {
  db = await createDatabase();
  session = await addSession(ANA);
  return () => db.close();
});

describe("evolução isolada por conta", () => {
  it("não é vista, criada nem alterada por outra conta", async () => {
    await write(ANA);
    expect(await read(ANA)).toHaveLength(1);
    expect(await read(BIA)).toEqual([]);
    expect(await change(BIA, 1, sealedAs("C"))).toEqual([]);
    await expect(write(BIA, await addSession(BIA), SEALED, ANA)).rejects.toThrow("row-level security");
  });

  it("não se liga à sessão de outra conta", async () => {
    await expect(write(ANA, await addSession(BIA))).rejects.toThrow("row-level security");
  });

  it("não muda de sessão nem de dono", async () => {
    await write(ANA);
    for (const set of [`appointment_id = '${await addSession(ANA)}'`, `owner_id = '${BIA}'`, "version = 9"]) {
      await expect(queryAs(db, ANA, `update public.session_notes set ${set}`)).rejects.toThrow("permission denied");
    }
  });

  it("não é apagada, nem lida sem login", async () => {
    await write(ANA);
    for (const table of ["session_notes", "session_note_versions"]) {
      await expect(queryAs(db, ANA, `delete from public.${table}`)).rejects.toThrow("permission denied");
      await expect(
        db.transaction(async (tx) => {
          await tx.exec("set local role anon");
          await tx.query(`select * from public.${table}`);
        }),
      ).rejects.toThrow("permission denied");
    }
  });
});

describe("gravar a evolução", () => {
  it("recusa texto aberto e uma segunda para a mesma sessão", async () => {
    await expect(write(ANA, session, "Paciente relatou")).rejects.toMatchObject({ code: "23514" });
    await write(ANA);
    await expect(write(ANA)).rejects.toMatchObject({ code: "23505" });
  });

  it("aceita texto longo", async () => {
    await write(ANA, session, `v1.${"A".repeat(16)}.${"B".repeat(1_500_000)}`);
    expect(await read(ANA)).toHaveLength(1);
  });

  it("só aceita quem partiu da versão atual", async () => {
    await write(ANA);
    expect(await change(ANA, 1, sealedAs("C"))).toEqual([{ version: 2 }]);
    expect(await change(ANA, 1, sealedAs("D"))).toEqual([]);
    expect((await read(ANA))[0]).toMatchObject({ version: 2, sealed: sealedAs("C") });
  });

  it("rascunho não guarda versões", async () => {
    await write(ANA);
    await change(ANA, 1, sealedAs("C"));
    await change(ANA, 2, sealedAs("D"), "2026-12-29T18:00:00Z");
    expect(await versions(ANA)).toEqual([]);
  });

  it("corrigir a concluída guarda a anterior, que ninguém altera", async () => {
    await write(ANA);
    await change(ANA, 1, sealedAs("C"), "2026-12-29T18:00:00Z");
    await change(ANA, 2, sealedAs("D"));
    await change(ANA, 3, sealedAs("E"));

    expect((await read(ANA))[0]!.sealed).toBe(sealedAs("E"));
    expect(await versions(ANA)).toEqual([
      { version: 2, sealed: sealedAs("C") },
      { version: 3, sealed: sealedAs("D") },
    ]);
    expect(await versions(BIA)).toEqual([]);
    await expect(queryAs(db, ANA, "update public.session_note_versions set version = 9")).rejects.toThrow(
      "permission denied",
    );
  });

  it("a concluída não volta a rascunho, nem muda de data", async () => {
    await write(ANA);
    await change(ANA, 1, SEALED, "2026-12-29T18:00:00Z");
    await queryAs(db, ANA, "update public.session_notes set finished_at = null");
    await queryAs(db, ANA, "update public.session_notes set finished_at = '2020-01-01'");
    expect((await read(ANA))[0]!.finished_at?.toISOString()).toBe("2026-12-29T18:00:00.000Z");
    expect(await versions(ANA)).toEqual([]);
  });

  it("não cria versão em evolução de outra conta", async () => {
    await write(ANA);
    await expect(
      queryAs(
        db,
        BIA,
        "insert into public.session_note_versions (appointment_id, version, sealed, saved_at) values ($1, 1, $2, now())",
        [session, SEALED],
      ),
    ).rejects.toThrow("row-level security");
  });

  it("a migration pode ser repetida, e só sobra uma função de restaurar", async () => {
    await write(ANA);
    await applyMigrations(db);
    expect(await read(ANA)).toHaveLength(1);
    const { rows } = await db.query("select 1 from pg_proc where proname = 'restore_backup'");
    expect(rows).toHaveLength(1);
  });
});
