import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { applyMigrations, createDatabase } from "./database";

let fresh: PGlite;
let panel: PGlite;

beforeAll(async () => {
  fresh = await createDatabase("new");
  panel = await createDatabase("panel");
  return async () => {
    await fresh.close();
    await panel.close();
  };
});

/** Colunas, restrições, índices, regras e RLS de `public`, em ordem estável. */
async function describeSchema(db: PGlite) {
  const list = async (sql: string) =>
    (await db.query<{ item: string }>(sql)).rows.map(({ item }) => item);

  return {
    columns: await list(`
      select concat_ws(' ', table_name, column_name, data_type, numeric_precision, numeric_scale,
                       is_nullable, column_default) as item
      from information_schema.columns where table_schema = 'public' order by 1`),
    constraints: await list(`
      select concat_ws(' ', conrelid::regclass, conname, pg_get_constraintdef(oid)) as item
      from pg_constraint where connamespace = 'public'::regnamespace order by 1`),
    indexes: await list(`
      select indexdef as item from pg_indexes where schemaname = 'public' order by 1`),
    policies: await list(`
      select concat_ws(' ', tablename, policyname, cmd, roles, qual, with_check) as item
      from pg_policies where schemaname = 'public' order by 1`),
    unprotected: await list(`
      select relname as item from pg_class
      where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity order by 1`),
  };
}

describe("estrutura do banco", () => {
  it("banco novo e banco do painel terminam iguais", async () => {
    const schema = await describeSchema(fresh);

    expect(schema.columns.length).toBeGreaterThan(0);
    expect(schema).toEqual(await describeSchema(panel));
  });

  it("aplicar as migrations de novo não muda nada", async () => {
    const before = await describeSchema(fresh);
    await applyMigrations(fresh);

    expect(await describeSchema(fresh)).toEqual(before);
  });
});
