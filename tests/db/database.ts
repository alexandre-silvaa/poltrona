import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { PGlite, types } from "@electric-sql/pglite";

const MIGRATIONS = path.resolve(import.meta.dirname, "../../supabase/migrations");

export const ANA = "00000000-0000-4000-8000-00000000000a";
export const BIA = "00000000-0000-4000-8000-00000000000b";

/** De onde o banco veio: criado do zero ou pelo painel do Supabase, como o primeiro. */
export type DatabaseOrigin = "new" | "panel";

const readTestSql = (file: string) => readFileSync(path.join(import.meta.dirname, file), "utf8");

/** `before`: para antes desta migration, para testar a passagem por ela. */
export async function applyMigrations(db: PGlite, { before }: { before?: string } = {}) {
  for (const file of readdirSync(MIGRATIONS).sort()) {
    if (before && file >= before) break;
    await db.exec(readFileSync(path.join(MIGRATIONS, file), "utf8"));
  }
}

/** Postgres em memória com as migrations reais aplicadas e dois usuários. */
export async function createDatabase(
  origin: DatabaseOrigin = "new",
  options: Parameters<typeof applyMigrations>[1] = {},
) {
  // Datas como texto, para o fuso da máquina não mudar o dia.
  const db = await PGlite.create({ parsers: { [types.DATE]: (value) => value } });

  await db.exec(readTestSql("base-schema.sql"));
  if (origin === "panel") await db.exec(readTestSql("panel-schema.sql"));
  await applyMigrations(db, options);
  await db.query("insert into auth.users (id) values ($1), ($2)", [ANA, BIA]);

  return db;
}

/** Executa como o usuário logado, com o RLS valendo. */
export async function queryAs<T>(
  db: PGlite,
  userId: string,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await tx.exec("set local role authenticated");
    return (await tx.query<T>(sql, params)).rows;
  });
}

/** Tem a forma de um conteúdo cifrado, que é tudo o que o banco consegue conferir. */
export const SEALED = `v1.${"A".repeat(16)}.${"B".repeat(363)}`;

type PlanInput = {
  type?: "PACKAGE" | "SINGLE" | "MONTHLY";
  amount?: number;
  amountMode?: "TOTAL" | "PER_OCCURRENCE";
  occurrences?: number | null;
  startDate?: string;
};

/** Cadastra paciente e plano pela mesma função que o app usa. */
export async function saveCustomer(db: PGlite, userId: string, plan: PlanInput = {}) {
  const [customer] = await queryAs<{ id: string }>(
    db,
    userId,
    `select id from public.save_customer_with_billing_plan(
       $1, true, $2, $3, $4, $5, $6, $7)`,
    [
      crypto.randomUUID(),
      SEALED,
      plan.type ?? "PACKAGE",
      plan.amount ?? 400,
      plan.amountMode ?? "TOTAL",
      plan.occurrences === undefined ? 4 : plan.occurrences,
      plan.startDate ?? "2026-01-10",
    ],
  );
  const [{ id: planId }] = await queryAs<{ id: string }>(
    db,
    userId,
    "select id from public.billing_plans where customer_id = $1",
    [customer.id],
  );

  return { customerId: customer.id, planId };
}

export async function generate(db: PGlite, userId: string, planId: string, month: string) {
  const [{ created }] = await queryAs<{ created: number }>(
    db,
    userId,
    "select public.generate_plan_payments($1, $2) as created",
    [planId, month],
  );
  return created;
}

export function listPayments(db: PGlite, userId: string, planId: string) {
  return queryAs<{ due_date: string; amount: string; status: string }>(
    db,
    userId,
    "select due_date, amount, status from public.payments where billing_plan_id = $1 order by due_date",
    [planId],
  );
}
