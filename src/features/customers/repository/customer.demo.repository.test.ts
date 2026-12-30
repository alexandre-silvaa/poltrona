import { beforeEach, describe, expect, it } from "vitest";
import { createDemoStore } from "@/features/demo/demo.store";
import { createDemoCustomerRepository } from "./customer.demo.repository";
import type { SaveCustomerDTO } from "../types/customer.types";

const NEW_CUSTOMER: SaveCustomerDTO = {
  name: "Zeca Exemplo",
  email: "zeca@exemplo.com",
  phone: null,
  notes: null,
  billingType: "PACKAGE",
  amount: 500,
  amountMode: "TOTAL",
  occurrencesPerMonth: 4,
  startDate: "2026-12-10",
};

let repository: ReturnType<typeof createDemoCustomerRepository>;
const list = (filters = {}, page = 1) => repository.list({ page, pageSize: 10, filters });

beforeEach(() => {
  repository = createDemoCustomerRepository(createDemoStore("2026-12-28"));
});

describe("pacientes na demonstração", () => {
  it("lista por nome, em páginas", async () => {
    const first = await list();
    const second = await list({}, 2);
    const names = [...first.data, ...second.data].map((customer) => customer.name);

    expect(first.pagination).toEqual({ page: 1, pageSize: 10, total: 12, totalPages: 2 });
    expect(second.data).toHaveLength(2);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "pt-BR")));
  });

  it("busca por nome sem diferenciar maiúsculas", async () => {
    const { data } = await list({ search: "TÉO" });
    expect(data.map((customer) => customer.name)).toEqual(["Téo Almeida"]);
  });

  it("filtra por situação e por modalidade", async () => {
    expect((await list({ isActive: false })).data.map((c) => c.name)).toEqual(["Nina Sá"]);
    const singles = await list({ billingType: "SINGLE" });
    expect(singles.pagination.total).toBe(3);
    expect(singles.data.every((c) => c.billingPlan?.type === "SINGLE")).toBe(true);
  });

  it("cadastra e depois altera paciente e plano", async () => {
    const created = await repository.save(NEW_CUSTOMER);
    await repository.save({ ...NEW_CUSTOMER, name: "Zeca Mudado", amount: 600 }, created.id);

    const saved = await repository.getById(created.id);
    expect(saved.name).toBe("Zeca Mudado");
    expect(saved.billingPlan?.amount).toBe(600);
    expect((await list()).pagination.total).toBe(13);
  });

  it("guarda nascimento, CPF e responsável, e apaga quando vêm vazios", async () => {
    const personal = {
      birthDate: "2015-05-10",
      cpf: "11144477735",
      guardian: { name: "Carla Exemplo", cpf: null },
    };
    const { id } = await repository.save({ ...NEW_CUSTOMER, ...personal });
    expect(await repository.getById(id)).toMatchObject(personal);

    await repository.save(NEW_CUSTOMER, id);
    expect(await repository.getById(id)).toMatchObject({ birthDate: null, cpf: null, guardian: null });
  });

  it("tira o inativo da contagem e do seletor", async () => {
    const { data } = await list({ search: "Marina" });
    await repository.setActive(data[0].id, false);

    expect(await repository.countActive()).toBe(10);
    expect((await repository.listOptions()).map((o) => o.name)).not.toContain("Marina Lopes");
  });

  it("avisa quando o paciente não existe, com o mesmo código do banco", async () => {
    await expect(repository.getById("nao-existe")).rejects.toMatchObject({ code: "PGRST116" });
  });
});
