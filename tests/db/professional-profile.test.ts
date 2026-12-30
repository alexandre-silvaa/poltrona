import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { ANA, applyMigrations, BIA, createDatabase, queryAs, SEALED } from "./database";

let db: PGlite;

beforeEach(async () => {
  db = await createDatabase();
  return () => db.close();
});

const OTHER_SEALED = SEALED.replaceAll("B", "C");

/** Como o aplicativo grava: cria ou troca a linha da conta. */
const save = (user: string, sealed = SEALED, owner = user) =>
  queryAs(
    db,
    user,
    `insert into public.professional_profiles (owner_id, sealed) values ($1, $2)
     on conflict (owner_id) do update set sealed = excluded.sealed`,
    [owner, sealed],
  );
const read = (user: string) =>
  queryAs<{ owner_id: string; sealed: string }>(db, user, "select * from public.professional_profiles");

describe("perfil profissional", () => {
  it("é um por conta: gravar de novo troca, sem duplicar", async () => {
    await save(ANA);
    await save(ANA, OTHER_SEALED);
    expect(await read(ANA)).toEqual([{ owner_id: ANA, sealed: OTHER_SEALED }]);
  });

  it("não é visto, criado nem trocado por outra conta", async () => {
    await save(ANA);
    expect(await read(BIA)).toEqual([]);
    await expect(save(BIA, OTHER_SEALED, ANA)).rejects.toThrow("row-level security");
    await queryAs(db, BIA, "update public.professional_profiles set sealed = $1", [OTHER_SEALED]);
    expect((await read(ANA))[0]!.sealed).toBe(SEALED);
  });

  it("não muda de dono", async () => {
    await save(ANA);
    await expect(
      queryAs(db, ANA, "update public.professional_profiles set owner_id = $1", [BIA]),
    ).rejects.toThrow("row-level security");
  });

  it("recusa texto aberto", async () => {
    await expect(save(ANA, "Clara Exemplo")).rejects.toMatchObject({ code: "23514" });
  });

  it("não pode ser apagado pelo aplicativo, nem lido sem login", async () => {
    await save(ANA);
    await expect(queryAs(db, ANA, "delete from public.professional_profiles")).rejects.toThrow("permission denied");
    await expect(
      db.transaction(async (tx) => {
        await tx.exec("set local role anon");
        await tx.query("select * from public.professional_profiles");
      }),
    ).rejects.toThrow("permission denied");
  });

  it("a migration pode ser repetida, e só sobra uma função de restaurar", async () => {
    await save(ANA);
    await applyMigrations(db);
    expect(await read(ANA)).toHaveLength(1);
    const { rows } = await db.query("select 1 from pg_proc where proname = 'restore_backup'");
    expect(rows).toHaveLength(1);
  });
});
