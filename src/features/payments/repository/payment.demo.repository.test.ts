import { beforeEach, describe, expect, it } from "vitest";
import { createDemoStore, type DemoStore } from "@/features/demo/demo.store";
import { createDemoPaymentRepository } from "./payment.demo.repository";
import type { PaymentFilters } from "../types/payment.types";

const TODAY = "2026-12-28";
const DECEMBER = { from: "2026-12-01", to: "2026-12-31" };

let store: DemoStore;
let repository: ReturnType<typeof createDemoPaymentRepository>;
const list = (filters: PaymentFilters = {}) =>
  repository.list({ page: 1, pageSize: 100, filters });

beforeEach(() => {
  store = createDemoStore(TODAY);
  repository = createDemoPaymentRepository(store, () => TODAY);
});

describe("pagamentos na demonstração", () => {
  it("lista do vencimento mais novo para o mais antigo", async () => {
    const dates = (await list()).data.map((payment) => payment.due_date);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("filtra por paciente, nome, situação e período", async () => {
    const teo = store.customers.find((customer) => customer.name === "Téo Almeida")!;
    const byId = await list({ customerId: teo.id });
    const byName = await list({ search: "téo" });
    expect(byId.data.length).toBeGreaterThan(0);
    expect(byName.data).toEqual(byId.data);

    const overdue = await list({ status: "OVERDUE" });
    expect(overdue.data.length).toBeGreaterThan(0);
    expect(overdue.data.every((p) => p.status === "PENDING" && p.due_date < TODAY)).toBe(true);

    const november = await list({ dueFrom: "2026-11-01", dueTo: "2026-11-30" });
    expect(november.data.every((p) => p.due_date.startsWith("2026-11"))).toBe(true);
  });

  it("registra o pagamento de uma cobrança atrasada e atualiza o resumo", async () => {
    const before = await repository.getSummary(DECEMBER);
    const { data } = await repository.listOpenByDueDate({ overdue: true, limit: 1 });
    await repository.markAsPaid(data[0].id, { paidOn: TODAY, method: "PIX" });
    const after = await repository.getSummary(DECEMBER);

    expect(after.overdueCount).toBe(before.overdueCount - 1);
    expect(after.receivedTotal).toBe(before.receivedTotal + data[0].amount);
  });

  it("cancela e reabre uma cobrança", async () => {
    const [payment] = (await repository.listOpenByDueDate({ overdue: false, limit: 1 })).data;
    expect((await repository.cancel(payment.id)).status).toBe("CANCELED");
    expect((await repository.reopen(payment.id)).status).toBe("PENDING");
  });

  it("gera o mês uma vez só e não recria cobrança cancelada", async () => {
    const created = await repository.generateForMonth("2027-01-01");
    expect(created).toBeGreaterThan(0);
    const january = await list({ dueFrom: "2027-01-01", dueTo: "2027-01-31", status: "PENDING" });
    await repository.cancel(january.data.find((p) => p.reference_month === "2027-01-01")!.id);

    expect(await repository.generateForMonth("2027-01-01")).toBe(0);
  });

  it("guarda o número do recibo na cobrança", async () => {
    const [payment] = (await list({ status: "PAID" })).data;
    await repository.saveReceiptNumber(payment.id, 7);
    expect(await repository.listReceiptNumbers()).toEqual([{ paymentId: payment.id, number: 7 }]);
  });

  it("cria e edita uma cobrança", async () => {
    const [customer] = store.customers;
    const data = {
      customerId: customer.id,
      billingPlanId: null,
      amount: 150,
      dueDate: "2027-01-05",
      method: null,
      notes: null,
    };
    const created = await repository.create(data);
    const updated = await repository.update(created.id, { ...data, amount: 175 });
    expect(updated).toMatchObject({ id: created.id, amount: 175, status: "PENDING" });
  });
});
