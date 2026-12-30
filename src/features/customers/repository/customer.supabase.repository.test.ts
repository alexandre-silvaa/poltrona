import { describe, expect, it } from "vitest";
import { createFakeSupabase, createOpenVault, OWNER } from "../../../../tests/support/fake-supabase";
import type { SaveCustomerDTO } from "../types/customer.types";
import { createSupabaseCustomerRepository } from "./customer.supabase.repository";

type Vault = Awaited<ReturnType<typeof createOpenVault>>;

const content = {
  name: "Marina Lopes",
  birthDate: "2015-05-10",
  cpf: "11144477735",
  guardian: { name: "Carla Exemplo", cpf: "12345678909" },
  email: "marina@exemplo.com",
  phone: null,
  notes: "Prefere manhã.",
};
const input: SaveCustomerDTO = {
  ...content,
  phone: "",
  billingType: "PACKAGE",
  amount: 720,
  amountMode: "TOTAL",
  occurrencesPerMonth: 4,
  startDate: "2026-07-10",
};
const plan = {
  id: "p1",
  type: "PACKAGE",
  amount: 720,
  amount_mode: "TOTAL",
  occurrences_per_month: 4,
  start_date: "2026-07-10",
  is_active: true,
  created_at: "2026-07-01T12:00:00Z",
};

async function rowOf(vault: Vault, id: string, name: string, change: object = {}) {
  return {
    id,
    owner_id: OWNER,
    is_active: true,
    created_at: "2026-07-01T12:00:00Z",
    updated_at: "2026-07-01T12:00:00Z",
    sealed: await vault.seal("customers", id, { ...content, name }),
    billing_plans: [plan],
    ...change,
  };
}

const page = (filters = {}, number = 1, pageSize = 10) => ({ page: number, pageSize, filters });

describe("salvar paciente", () => {
  it("manda só conteúdo cifrado, com id sorteado no navegador", async () => {
    const vault = await createOpenVault();
    const { client, requests, sent } = createFakeSupabase(({ body }) => {
      const { p_customer_id, p_sealed } = body as Record<string, string>;
      return { rows: { id: p_customer_id, owner_id: OWNER, is_active: true, sealed: p_sealed } };
    });

    const saved = await createSupabaseCustomerRepository(client, vault).save(input);

    const body = requests[0]!.body as Record<string, string>;
    expect(body.p_is_new).toBe(true);
    expect(body.p_customer_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(await vault.unseal("customers", body.p_customer_id!, body.p_sealed!)).toEqual(content);
    expect(sent()).not.toMatch(/marina|lopes|manhã|carla|2015-05|11144477735|12345678909/i);
    expect(saved).toMatchObject({ id: body.p_customer_id, name: "Marina Lopes", phone: null });
    expect(saved).not.toHaveProperty("sealed");
  });

  it("altera mantendo o id e os campos que esta versão não conhece", async () => {
    const vault = await createOpenVault();
    const sealed = await vault.seal("customers", "c1", { ...content, name: "Antigo", futuro: { x: 1 } });
    const { client, requests } = createFakeSupabase(({ method, body }) => ({
      rows: { id: "c1", sealed: method === "POST" ? (body as { p_sealed: string }).p_sealed : sealed },
    }));

    await createSupabaseCustomerRepository(client, vault).save(input, "c1");

    const body = requests.at(-1)!.body as Record<string, string>;
    expect(body).toMatchObject({ p_customer_id: "c1", p_is_new: false });
    expect(await vault.unseal("customers", "c1", body.p_sealed!)).toEqual({
      ...content,
      futuro: { x: 1 },
    });
  });

  it("não grava por cima de um registro que não abre", async () => {
    const vault = await createOpenVault();
    const sealed = await vault.seal("customers", "outro", content);
    const { client, requests } = createFakeSupabase(() => ({ rows: { id: "c1", sealed } }));
    await expect(createSupabaseCustomerRepository(client, vault).save(input, "c1")).rejects.toMatchObject({
      code: "vault_unreadable",
    });
    expect(requests.map(({ method }) => method)).toEqual(["GET"]);
  });

  it("não envia nada com o cofre trancado", async () => {
    const vault = await createOpenVault();
    vault.lock();
    const { client, requests } = createFakeSupabase(() => ({ rows: {} }));
    await expect(createSupabaseCustomerRepository(client, vault).save(input)).rejects.toMatchObject({
      code: "vault_locked",
    });
    expect(requests).toEqual([]);
  });
});

describe("listar pacientes", () => {
  it("abre, ordena e procura no navegador, sem mandar a busca ao servidor", async () => {
    const vault = await createOpenVault();
    const rows = [
      await rowOf(vault, "1", "Otto Lima"),
      await rowOf(vault, "2", "Álvaro Reis"),
      await rowOf(vault, "3", "João Prado", { is_active: false }),
    ];
    const { client, sent } = createFakeSupabase(() => ({ rows }));
    const repository = createSupabaseCustomerRepository(client, vault);

    const all = await repository.list(page());
    expect(all.data.map(({ name }) => name)).toEqual(["Álvaro Reis", "João Prado", "Otto Lima"]);
    expect(all.data[0]).toMatchObject({ email: content.email, billingPlan: { id: "p1", amount: 720 } });
    expect(all.data[0]).not.toHaveProperty("sealed");

    const found = await repository.list(page({ search: "joao" }));
    expect(found.data.map(({ id }) => id)).toEqual(["3"]);
    expect(found.pagination).toMatchObject({ total: 1, totalPages: 1 });
    expect(sent()).not.toMatch(/joao/i);
  });

  it("abre um registro gravado antes de existirem nascimento, CPF e responsável", async () => {
    const vault = await createOpenVault();
    const old = { name: "Marina Lopes", email: null, phone: null, notes: null };
    const row = await rowOf(vault, "1", "", { sealed: await vault.seal("customers", "1", old) });
    const { client } = createFakeSupabase(() => ({ rows: [row] }));
    const { data } = await createSupabaseCustomerRepository(client, vault).list(page());
    expect(data[0]).toMatchObject({ ...old, birthDate: null, cpf: null, guardian: null });
  });

  it("junta todas as páginas do servidor antes de procurar", async () => {
    const vault = await createOpenVault();
    const rows = await Promise.all(
      Array.from({ length: 5 }, (_, index) => rowOf(vault, String(index), `Paciente ${index}`)),
    );
    const { client, requests } = createFakeSupabase(({ params }) => {
      const offset = Number(params.get("offset") ?? 0);
      return { rows: rows.slice(offset, offset + 2), count: rows.length };
    });

    const result = await createSupabaseCustomerRepository(client, vault).list(page({}, 2, 3));
    expect(result.pagination.total).toBe(5);
    expect(result.data.map(({ name }) => name)).toEqual(["Paciente 3", "Paciente 4"]);
    expect(requests).toHaveLength(3);
  });

  it("marca o registro que não abre, sem derrubar os outros", async () => {
    const vault = await createOpenVault();
    const good = await rowOf(vault, "1", "Marina Lopes");
    const { client } = createFakeSupabase(() => ({
      rows: [good, { ...good, id: "2" }], // conteúdo copiado para outra linha
    }));

    const { data } = await createSupabaseCustomerRepository(client, vault).list(page());
    expect(data.find(({ id }) => id === "1")).toMatchObject({ name: "Marina Lopes" });
    expect(data.find(({ id }) => id === "1")).not.toHaveProperty("unreadable");
    expect(data.find(({ id }) => id === "2")).toMatchObject({
      name: "Registro que não abre",
      birthDate: null,
      cpf: null,
      guardian: null,
      email: null,
      notes: null,
      unreadable: true,
    });
  });

  it("não entrega nada se o cofre trancar antes de a resposta chegar", async () => {
    const vault = await createOpenVault();
    const row = await rowOf(vault, "1", "Marina Lopes");
    const { client } = createFakeSupabase(() => {
      vault.lock();
      return { rows: [row] };
    });
    await expect(createSupabaseCustomerRepository(client, vault).list(page())).rejects.toMatchObject({
      code: "vault_locked",
    });
  });

  it("oferece só os ativos nos seletores, em ordem", async () => {
    const vault = await createOpenVault();
    const rows = [await rowOf(vault, "1", "Otto"), await rowOf(vault, "2", "Ana")];
    const { client, requests } = createFakeSupabase(() => ({ rows }));
    const options = await createSupabaseCustomerRepository(client, vault).listOptions();
    expect(requests[0]!.params.get("is_active")).toBe("eq.true");
    expect(options.map(({ name }) => name)).toEqual(["Ana", "Otto"]);
    expect(Object.keys(options[0]!).sort()).toEqual(["billingPlan", "id", "name"]);
  });
});
