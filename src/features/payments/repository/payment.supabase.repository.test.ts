import { describe, expect, it } from "vitest";
import { createFakeSupabase, createOpenVault, OWNER } from "../../../../tests/support/fake-supabase";
import type { SavePaymentDTO } from "../types/payment.types";
import { createSupabasePaymentRepository } from "./payment.supabase.repository";

type Vault = Awaited<ReturnType<typeof createOpenVault>>;

const input: SavePaymentDTO = {
  customerId: "c1",
  billingPlanId: null,
  amount: 180,
  dueDate: "2026-07-10",
  method: null,
  notes: "Combinou pagar em duas vezes",
};

const customer = async (vault: Vault, id: string, name: string) => ({
  id,
  sealed: await vault.seal("customers", id, { name, email: null, phone: null, notes: null }),
});

const paymentRow = (id: string, change: object = {}) => ({
  id,
  owner_id: OWNER,
  customer_id: "c1",
  amount: 180,
  due_date: "2020-01-10",
  status: "PENDING",
  sealed: null,
  customer: null,
  ...change,
});

/** Servidor com uma cobrança, que devolve o que foi gravado por último. */
function serve(initial: string | null) {
  let sealed = initial;
  const { client, requests, sent } = createFakeSupabase(({ method, body }) => {
    if (method !== "GET") sealed = (body as { sealed: string | null }).sealed;
    return { rows: { id: "x", ...(body as object), sealed } };
  });
  const writes = () =>
    requests.filter(({ method }) => method !== "GET").map(({ body }) => (body as { sealed: string | null }).sealed);
  return { client, writes, sent };
}

describe("gravar cobrança", () => {
  it("cifra a observação e grava na conta dona do cofre", async () => {
    const vault = await createOpenVault();
    const { client, requests, sent } = createFakeSupabase(({ body }) => ({ rows: body }));
    const saved = await createSupabasePaymentRepository(client, vault).create(input);

    const body = requests[0]!.body as Record<string, string>;
    expect(body.owner_id).toBe(OWNER);
    expect(await vault.unseal("payments", body.id!, body.sealed!)).toEqual({ notes: input.notes });
    expect(sent()).not.toMatch(/combinou/i);
    expect(saved).toMatchObject({ id: body.id, notes: input.notes });
    expect(saved).not.toHaveProperty("sealed");
  });

  it("deixa vazio quando não há observação", async () => {
    const vault = await createOpenVault();
    const { client, writes } = serve(null);
    const repository = createSupabasePaymentRepository(client, vault);
    await repository.create({ ...input, notes: null });
    await repository.update("x", { ...input, notes: null });
    expect(writes()).toEqual([null, null]);
  });

  it("cifra de novo ao alterar", async () => {
    const vault = await createOpenVault();
    const { client, writes } = serve(null);
    await createSupabasePaymentRepository(client, vault).update("x", input);
    expect(await vault.unseal("payments", "x", writes()[0]!)).toEqual({ notes: input.notes });
  });
});

describe("número do recibo", () => {
  it("guarda cifrado, sem perder a observação", async () => {
    const vault = await createOpenVault();
    const { client, writes, sent } = serve(await vault.seal("payments", "x", { notes: "Em dinheiro" }));
    const saved = await createSupabasePaymentRepository(client, vault).saveReceiptNumber("x", 4711);
    expect(await vault.unseal("payments", "x", writes()[0]!)).toEqual({ notes: "Em dinheiro", receiptNumber: 4711 });
    expect(saved).toMatchObject({ notes: "Em dinheiro", receiptNumber: 4711 });
    expect(sent()).not.toMatch(/4711/);
  });

  it("continua na cobrança depois de editar, até quando a observação sai", async () => {
    const vault = await createOpenVault();
    const { client, writes } = serve(await vault.seal("payments", "x", { notes: "Antiga", receiptNumber: 10 }));
    await createSupabasePaymentRepository(client, vault).update("x", { ...input, notes: null });
    expect(await vault.unseal("payments", "x", writes()[0]!)).toEqual({ notes: null, receiptNumber: 10 });
  });

  it("não grava por cima do que não abre", async () => {
    const vault = await createOpenVault();
    const { client, writes } = serve(await vault.seal("payments", "outra", { notes: "De outra cobrança" }));
    const repository = createSupabasePaymentRepository(client, vault);
    await expect(repository.saveReceiptNumber("x", 1)).rejects.toMatchObject({ code: "vault_unreadable" });
    await expect(repository.update("x", input)).rejects.toMatchObject({ code: "vault_unreadable" });
    expect(writes()).toEqual([]);
  });

  it("lista os números já usados e ignora cobrança sem recibo ou que não abre", async () => {
    const vault = await createOpenVault();
    const rows = [
      { id: "a", sealed: await vault.seal("payments", "a", { notes: null, receiptNumber: 10 }) },
      { id: "b", sealed: await vault.seal("payments", "b", { notes: "Sem recibo" }) },
      { id: "c", sealed: await vault.seal("payments", "outra", { notes: null, receiptNumber: 99 }) },
    ];
    const { client } = createFakeSupabase(() => ({ rows }));
    expect(await createSupabasePaymentRepository(client, vault).listReceiptNumbers()).toEqual([
      { paymentId: "a", number: 10 },
    ]);
  });
});

describe("listar cobranças", () => {
  it("mostra nome e observação abertos", async () => {
    const vault = await createOpenVault();
    const row = paymentRow("x", {
      sealed: await vault.seal("payments", "x", { notes: "Em dinheiro" }),
      customer: await customer(vault, "c1", "Marina Lopes"),
    });
    const { client } = createFakeSupabase(() => ({ rows: [row] }));
    const { data } = await createSupabasePaymentRepository(client, vault).list({
      page: 1,
      pageSize: 10,
      filters: {},
    });
    expect(data[0]).toMatchObject({
      notes: "Em dinheiro",
      customer: { id: "c1", name: "Marina Lopes" },
      displayStatus: "OVERDUE",
    });
    expect(JSON.stringify(data)).not.toContain("sealed");
  });

  it("procura pelo nome sem mandar o nome ao servidor", async () => {
    const vault = await createOpenVault();
    const customers = [
      await customer(vault, "c1", "João Prado"),
      await customer(vault, "c2", "Marina Lopes"),
      await customer(vault, "c3", "Joana Reis"),
    ];
    const { client, requests, sent } = createFakeSupabase(({ path }) =>
      path === "/customers" ? { rows: customers } : { rows: [] },
    );
    await createSupabasePaymentRepository(client, vault).list({
      page: 1,
      pageSize: 10,
      filters: { search: "joa" },
    });
    expect(requests.find(({ path }) => path === "/payments")!.params.get("customer_id")).toBe("in.(c1,c3)");
    expect(sent()).not.toMatch(/joa/i);
  });

  it("nem consulta cobranças quando nenhum paciente tem o nome", async () => {
    const vault = await createOpenVault();
    const { client, requests } = createFakeSupabase(() => ({ rows: [] }));
    const result = await createSupabasePaymentRepository(client, vault).list({
      page: 1,
      pageSize: 10,
      filters: { search: "zzz" },
    });
    expect(result).toEqual({ data: [], pagination: { page: 1, pageSize: 10, total: 0, totalPages: 0 } });
    expect(requests.map(({ path }) => path)).toEqual(["/customers"]);
  });

  it("marca a observação e o nome que não abrem", async () => {
    const vault = await createOpenVault();
    const stolen = await vault.seal("payments", "outra", { notes: "De outra cobrança" });
    const { client } = createFakeSupabase(() => ({
      rows: [paymentRow("x", { sealed: stolen, customer: { id: "c1", sealed: stolen } })],
    }));
    const { data } = await createSupabasePaymentRepository(client, vault).listOpenByDueDate({
      overdue: true,
      limit: 5,
    });
    expect(data[0]).toMatchObject({
      notes: null,
      unreadable: true,
      customer: { id: "c1", name: "Registro que não abre" },
    });
  });
});
