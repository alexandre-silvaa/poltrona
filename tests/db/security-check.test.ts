import { readFileSync } from "node:fs";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { createDatabase } from "./database";

const CHECK = readFileSync(path.resolve(import.meta.dirname, "../../supabase/checks/security.sql"), "utf8");

/** Roda a conferência como quem administra o banco, no SQL Editor. */
const check = async (db: Pick<PGlite, "query">) =>
  (await db.query<{ resultado: string }>(CHECK)).rows.map(({ resultado }) => resultado);

describe.each(["new", "panel"] as const)("conferência de segurança (banco: %s)", (origin) => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createDatabase(origin);
    return () => db.close();
  });

  it("não acha nada de errado depois das migrations", async () => {
    expect(await check(db)).toEqual(["Tudo certo."]);
  });

  it.each([
    ["alter table public.payments disable row level security", "Tabela sem RLS: payments"],
    [
      `create policy "Users can manage own payments" on public.payments for all using (auth.uid() = owner_id)`,
      "Regra de acesso desconhecida: payments, Users can manage own payments",
    ],
    [
      `drop policy "customers_select_own" on public.customers;
       create policy "customers_select_own" on public.customers for select to authenticated using (true)`,
      "Regra que não confere o dono: customers, customers_select_own",
    ],
    [
      `drop policy "customers_update_own" on public.customers;
       create policy "customers_update_own" on public.customers for update to authenticated
         using (owner_id = auth.uid()) with check (true)`,
      "Regra que não confere o dono: customers, customers_update_own",
    ],
    ["grant select on public.customers to anon", "Visitante sem login tem permissão em: customers"],
    ["grant delete on public.payments to authenticated", "Dá para apagar registros de: payments"],
    ["grant truncate on public.vault_devices to authenticated", "Dá para esvaziar a tabela: vault_devices"],
    [
      "grant select on public.vault_devices to authenticated",
      "A metade da chave que fica no servidor está legível: vault_devices",
    ],
    ["grant update on public.vault_keys to authenticated", "As cópias da chave podem ser alteradas: vault_keys"],
    [
      "grant execute on function public.generate_month_payments(date) to anon",
      "Visitante sem login chama a função: generate_month_payments",
    ],
    [
      "create function public.solta() returns integer language sql security definer as 'select 1'",
      "Função que ignora as regras de acesso: solta",
    ],
    ["create view public.todos as select id from public.customers", "Visão que pode ignorar as regras de acesso: todos"],
    ["drop table public.vault_devices cascade", "Falta aplicar uma migration: vault_devices"],
    [
      "alter table public.vault_devices drop column account_email",
      "Falta aplicar uma migration: vault_devices.account_email",
    ],
  ])("percebe: %s", async (damage, problem) => {
    await db.transaction(async (tx) => {
      await tx.exec(damage);
      expect(await check(tx)).toContain(problem);
      await tx.rollback();
    });
  });
});
