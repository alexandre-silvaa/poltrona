import { describe, expect, it } from "vitest";
import {
  createFakeSupabase,
  createOpenVault,
  OWNER,
  type RecordedRequest,
} from "../../../../tests/support/fake-supabase";
import type { BackupContent } from "../lib/backup-content";
import { createBackupRepository } from "./create-backup-repository";

type Vault = Awaited<ReturnType<typeof createOpenVault>>;
type Row = Record<string, unknown>;

const AT = "2026-07-01T12:00:00+00:00";
const person = (name: string) => ({ name, email: null, phone: null, notes: "Prefere manhã." });

const customerRow = async (vault: Vault, id: string, name: string): Promise<Row> => ({
  id,
  is_active: true,
  created_at: AT,
  sealed: await vault.seal("customers", id, person(name)),
});
const plan = {
  id: "p1",
  customer_id: "c1",
  type: "PACKAGE",
  amount: 400,
  amount_mode: "TOTAL",
  occurrences_per_month: 4,
  start_date: "2026-07-10",
  end_date: null,
  is_active: false,
  created_at: AT,
};
const payment = {
  id: "m1",
  customer_id: "c1",
  billing_plan_id: "p1",
  amount: 400,
  due_date: "2026-07-10",
  paid_at: AT,
  status: "PAID",
  payment_method: "PIX",
  reference_month: "2026-07-01",
  sequence: 1,
  created_at: AT,
};
const slot = {
  id: "s1",
  customer_id: "c1",
  start_time: "14:00:00",
  start_date: "2026-07-07",
  end_date: null,
  created_at: AT,
};
const appointment = {
  id: "a1",
  customer_id: "c1",
  weekly_slot_id: "s1",
  slot_date: "2026-07-14",
  session_date: "2026-07-15",
  start_time: "09:30:00",
  status: "DONE",
  created_at: AT,
};

const profile = {
  name: "Clara Exemplo",
  document: null,
  practice: "PSYCHOANALYSIS" as const,
  psychologyTitle: null,
  crp: null,
  isCrpActive: false,
  otherTitle: null,
  otherRegistration: null,
  serviceName: "Sessão de psicanálise",
};

const written = (text: string) => ({
  doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] },
});
const note = { appointment_id: "a1", version: 2, finished_at: AT, saved_at: AT, created_at: AT };
const anamnesis = { customer_id: "c1", version: 3, finished_at: AT, saved_at: AT, created_at: AT };
const noteVersion = { appointment_id: "a1", version: 1, saved_at: AT };

/** Servidor que devolve no máximo mil linhas por vez, como o de verdade. */
function serve(tables: Record<string, Row[]>) {
  return ({ path, params }: RecordedRequest) => {
    const rows = tables[path.slice(1)] ?? [];
    const from = Number(params.get("offset") ?? 0);
    return { rows: rows.slice(from, from + 1000), count: rows.length };
  };
}

describe("ler tudo para a cópia", () => {
  it("traz pacientes, planos, cobranças, agenda, perfil e evoluções abertos, sem o conteúdo cifrado", async () => {
    const vault = await createOpenVault();
    const { client } = createFakeSupabase(
      serve({
        customers: [await customerRow(vault, "c1", "Marina Lopes")],
        billing_plans: [plan],
        payments: [
          { ...payment, sealed: await vault.seal("payments", "m1", { notes: "Pagou adiantado.", receiptNumber: 10 }) },
          { ...payment, id: "m2", sequence: 2, sealed: null },
        ],
        weekly_slots: [slot],
        appointments: [appointment],
        professional_profiles: [{ sealed: await vault.seal("professional_profiles", OWNER, profile) }],
        session_notes: [{ ...note, sealed: await vault.seal("session_notes", "a1", written("Corrigida.")) }],
        customer_anamneses: [
          { ...anamnesis, sealed: await vault.seal("customer_anamneses", "c1", written("Queixa inicial.")) },
        ],
        // O banco copia a linha antiga como estava: a cifra continua amarrada à evolução.
        session_note_versions: [
          { ...noteVersion, sealed: await vault.seal("session_notes", "a1", written("Primeira.")) },
        ],
      }),
    );

    expect(await createBackupRepository(client, vault).readAll()).toEqual({
      customers: [{ id: "c1", is_active: true, created_at: AT, content: person("Marina Lopes") }],
      plans: [plan],
      payments: [
        { ...payment, content: { notes: "Pagou adiantado.", receiptNumber: 10 } },
        { ...payment, id: "m2", sequence: 2, content: null },
      ],
      slots: [slot],
      appointments: [appointment],
      profile: { content: profile },
      notes: [{ ...note, content: written("Corrigida.") }],
      noteVersions: [{ ...noteVersion, content: written("Primeira.") }],
      anamneses: [{ ...anamnesis, content: written("Queixa inicial.") }],
    });
  });

  it("não para nas primeiras mil linhas", async () => {
    const vault = await createOpenVault();
    const payments = Array.from({ length: 2300 }, (_, i) => ({
      ...payment,
      id: `m${i}`,
      billing_plan_id: null,
      sealed: null,
    }));
    const { client } = createFakeSupabase(
      serve({ customers: [await customerRow(vault, "c1", "Marina")], payments }),
    );
    const content = await createBackupRepository(client, vault).readAll();
    expect(new Set(content.payments.map(({ id }) => id)).size).toBe(2300);
    expect(content.profile).toBeNull();
  });

  it("marca o que não abre, sem perder o resto", async () => {
    const vault = await createOpenVault();
    const other = await createOpenVault();
    const { client } = createFakeSupabase(
      serve({
        customers: [await customerRow(other, "c1", "De outra chave"), await customerRow(vault, "c2", "Bento")],
        payments: [{ ...payment, billing_plan_id: null, sealed: await other.seal("payments", "m1", { notes: "x" }) }],
        professional_profiles: [{ sealed: await other.seal("professional_profiles", OWNER, profile) }],
      }),
    );
    const content = await createBackupRepository(client, vault).readAll();
    expect(content.customers.map((row) => row.content?.name ?? null)).toEqual([null, "Bento"]);
    expect(content.payments[0]).toMatchObject({ content: null, unreadable: true });
    expect(content.profile).toEqual({ content: null });
  });

  it("recusa uma leitura que mudou no meio", async () => {
    const vault = await createOpenVault();
    const { client } = createFakeSupabase(serve({ customers: [], payments: [{ ...payment, sealed: null }] }));
    await expect(createBackupRepository(client, vault).readAll()).rejects.toMatchObject({
      code: "backup_changed_while_reading",
    });
  });

  it("para se o cofre trancar", async () => {
    const vault = await createOpenVault();
    const row = await customerRow(vault, "c1", "Marina");
    const { client } = createFakeSupabase((request) => {
      if (request.path === "/payments") vault.lock();
      return serve({ customers: [row] })(request);
    });
    await expect(createBackupRepository(client, vault).readAll()).rejects.toMatchObject({
      code: "vault_locked",
    });
  });
});

describe("restaurar", () => {
  const content: BackupContent = {
    customers: [
      { id: "c1", is_active: false, created_at: AT, content: person("Marina Lopes") },
      { id: "c2", is_active: true, created_at: AT, content: null },
    ],
    plans: [plan],
    payments: [
      { ...payment, content: { notes: "Pagou adiantado.", receiptNumber: 10 } },
      { ...payment, id: "m2", sequence: 2, content: null },
    ],
    slots: [slot],
    appointments: [appointment],
    profile: { content: profile },
    notes: [{ ...note, content: written("Corrigida.") }],
    noteVersions: [{ ...noteVersion, content: null }],
    anamneses: [{ ...anamnesis, content: written("Queixa inicial.") }],
  };
  type Sent = Record<
    | "p_customers"
    | "p_plans"
    | "p_payments"
    | "p_slots"
    | "p_appointments"
    | "p_notes"
    | "p_note_versions"
    | "p_anamneses",
    Record<string, string>[]
  > & { p_profile_sealed: string | null };

  it("cifra tudo com a chave desta conta, com ids novos", async () => {
    const vault = await createOpenVault();
    const { client, requests, sent } = createFakeSupabase(() => ({ rows: 2 }));

    expect(await createBackupRepository(client, vault).restore(content)).toBe(2);

    expect(requests.map(({ path }) => path)).toEqual(["/rpc/restore_backup"]);
    expect(sent()).not.toMatch(/marina|lopes|manhã|adiantado|clara|corrigida|queixa|"content"|"(c1|c2|p1|m1|m2|s1|a1)"/i);
    const { p_customers, p_plans, p_payments, p_slots, p_appointments, p_profile_sealed } = requests[0]!
      .body as Sent;
    expect(await vault.unseal("professional_profiles", OWNER, p_profile_sealed!)).toEqual(profile);
    const [first, second] = p_customers;
    expect(await vault.unseal("customers", first!.id!, first!.sealed!)).toEqual(person("Marina Lopes"));
    expect(first).toMatchObject({ is_active: false, created_at: AT });
    expect(await vault.unseal("customers", second!.id!, second!.sealed!)).toMatchObject({
      name: "Registro que não abriu",
    });
    expect(p_plans[0]).toEqual({ ...plan, id: p_plans[0]!.id, customer_id: first!.id });
    expect(p_payments[0]).toMatchObject({ customer_id: first!.id, billing_plan_id: p_plans[0]!.id, status: "PAID" });
    expect(await vault.unseal("payments", p_payments[0]!.id!, p_payments[0]!.sealed!)).toEqual({
      notes: "Pagou adiantado.",
      receiptNumber: 10,
    });
    expect(p_payments[1]!.sealed).toBeNull();
    expect(p_slots).toEqual([{ ...slot, id: p_slots[0]!.id, customer_id: first!.id }]);
    expect(p_appointments).toEqual([
      { ...appointment, id: p_appointments[0]!.id, customer_id: first!.id, weekly_slot_id: p_slots[0]!.id },
    ]);

    const sessionId = p_appointments[0]!.id!;
    const { p_notes, p_note_versions, p_anamneses } = requests[0]!.body as Sent;
    expect(p_notes).toEqual([{ ...note, appointment_id: sessionId, sealed: p_notes[0]!.sealed }]);
    expect(await vault.unseal("session_notes", sessionId, p_notes[0]!.sealed!)).toEqual(written("Corrigida."));
    expect(p_anamneses).toEqual([{ ...anamnesis, customer_id: first!.id, sealed: p_anamneses[0]!.sealed }]);
    expect(await vault.unseal("customer_anamneses", first!.id!, p_anamneses[0]!.sealed!)).toEqual(
      written("Queixa inicial."),
    );
    expect(p_note_versions).toEqual([
      { ...noteVersion, appointment_id: sessionId, sealed: p_note_versions[0]!.sealed },
    ]);
    expect(await vault.unseal("session_notes", sessionId, p_note_versions[0]!.sealed!)).toEqual(
      written("Registro que não abriu"),
    );
  });

  it.each([
    ["sem perfil", null],
    ["com perfil que não abriu", { content: null }],
  ])("%s, restaura o resto", async (_, stored) => {
    const { client, requests } = createFakeSupabase(() => ({ rows: 2 }));
    await createBackupRepository(client, await createOpenVault()).restore({ ...content, profile: stored });
    expect((requests[0]!.body as Sent).p_profile_sealed).toBeNull();
  });

  it("não manda nada com o cofre trancado", async () => {
    const vault = await createOpenVault();
    vault.lock();
    const { client, requests } = createFakeSupabase(() => ({ rows: 2 }));
    await expect(createBackupRepository(client, vault).restore(content)).rejects.toMatchObject({
      code: "vault_locked",
    });
    expect(requests).toHaveLength(0);
  });

  it("recusa uma cópia com ligação solta antes de mandar", async () => {
    const vault = await createOpenVault();
    const { client, requests } = createFakeSupabase(() => ({ rows: 2 }));
    await expect(
      createBackupRepository(client, vault).restore({ ...content, customers: [] }),
    ).rejects.toMatchObject({ code: "backup_damaged" });
    expect(requests).toHaveLength(0);
  });
});

describe("conta vazia", () => {
  it.each([
    [0, false],
    [3, true],
  ])("com %i pacientes", async (count, expected) => {
    const { client, requests } = createFakeSupabase(() => ({ rows: [], count }));
    expect(await createBackupRepository(client, await createOpenVault()).hasCustomers()).toBe(expected);
    expect(requests[0]!.params.has("is_active")).toBe(false);
  });
});

describe("data da última cópia", () => {
  it("lê e grava uma por conta", async () => {
    const vault = await createOpenVault();
    const { client, requests } = createFakeSupabase(({ method }) =>
      method === "GET" ? { rows: [{ last_backup_at: AT }] } : { rows: null, status: 201 },
    );
    const repository = createBackupRepository(client, vault);
    expect(await repository.lastBackupAt()).toBe(AT);
    await repository.markDownloaded(AT);
    expect(requests[1]).toMatchObject({ path: "/backup_status", body: { owner_id: OWNER, last_backup_at: AT } });
  });

  it("devolve nulo para quem nunca baixou", async () => {
    const { client } = createFakeSupabase(() => ({ rows: [] }));
    expect(await createBackupRepository(client, await createOpenVault()).lastBackupAt()).toBeNull();
  });
});
