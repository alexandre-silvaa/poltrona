import { beforeEach, describe, expect, it } from "vitest";
import { createDemoStore, type DemoStore } from "@/features/demo/demo.store";
import type { ScheduleRepository } from "./schedule.repository";
import { createDemoScheduleRepository } from "./schedule.demo.repository";

const TODAY = "2026-12-29";
const WEEK = ["2026-12-28", "2027-01-03"] as const;

let store: DemoStore;
let repository: ScheduleRepository;
let marina: string;

beforeEach(() => {
  store = { ...createDemoStore(TODAY), slots: [], appointments: [] };
  repository = createDemoScheduleRepository(store, () => TODAY);
  marina = store.customers.find(({ name }) => name === "Marina Lopes")!.id;
});

const week = async (from: string = WEEK[0], to: string = WEEK[1]) =>
  (await repository.listBetween(from, to)).map(
    ({ customerName, date, startTime, status }) => `${customerName} ${date} ${startTime} ${status}`,
  );
const tuesdays = () => repository.createSlot({ customerId: marina, startDate: TODAY, startTime: "14:00" });

describe("agenda da demonstração", () => {
  it("cria avulsa e horário fixo", async () => {
    await repository.createSession({ customerId: marina, date: "2026-12-30", startTime: "10:00" });
    await tuesdays();
    expect(await week()).toEqual([
      "Marina Lopes 2026-12-29 14:00 SCHEDULED",
      "Marina Lopes 2026-12-30 10:00 SCHEDULED",
    ]);
    expect(await week("2027-01-04", "2027-01-10")).toEqual(["Marina Lopes 2027-01-05 14:00 SCHEDULED"]);
  });

  it("marcar a mesma sessão duas vezes, com a tela desatualizada, deixa uma linha", async () => {
    await tuesdays();
    const [session] = await repository.listBetween(...WEEK);
    const id = await repository.saveSession(session!, { status: "DONE" });
    expect(await repository.saveSession(session!, { status: "MISSED" })).toBe(id);
    expect(await week()).toEqual(["Marina Lopes 2026-12-29 14:00 MISSED"]);
    expect(store.appointments).toHaveLength(1);
  });

  it("exclui a avulsa e, no horário fixo, só aquele dia", async () => {
    await repository.createSession({ customerId: marina, date: "2026-12-30", startTime: "10:00" });
    await tuesdays();
    for (const session of await repository.listBetween(...WEEK)) await repository.removeSession(session);
    expect(await week()).toEqual([]);
    expect(await week("2027-01-04", "2027-01-10")).toEqual(["Marina Lopes 2027-01-05 14:00 SCHEDULED"]);
    expect(store.appointments.map(({ status }) => status)).toEqual(["DELETED"]);
  });

  it("não exclui a que tem evolução", async () => {
    await repository.createSession({ customerId: marina, date: TODAY, startTime: "10:00" });
    const [session] = await repository.listBetween(...WEEK);
    store.notes = [
      { appointmentId: session!.appointmentId!, content: null, version: 1, finishedAt: null, savedAt: TODAY },
    ];
    await expect(repository.removeSession(session!)).rejects.toMatchObject({ code: "PL004" });
    expect(await week()).toHaveLength(1);
  });

  it("muda o horário avulso e mantém a situação", async () => {
    await repository.createSession({ customerId: marina, date: TODAY, startTime: "10:00" });
    const [session] = await repository.listBetween(...WEEK);
    await repository.saveSession(session!, { status: "CANCELED" });
    await repository.saveSession(session!, { startTime: "11:30" });
    expect(await week()).toEqual(["Marina Lopes 2026-12-29 11:30 CANCELED"]);
  });

  it("muda o horário fixo, e só uma vez", async () => {
    await tuesdays();
    const [slot] = await repository.listSlots(marina);
    const change = { lastDate: "2027-01-04", startDate: "2027-01-07", startTime: "09:30" };
    await repository.changeSlot(slot!.id, change);
    expect(await week("2026-12-28", "2027-01-17")).toEqual([
      "Marina Lopes 2026-12-29 14:00 SCHEDULED",
      "Marina Lopes 2027-01-07 09:30 SCHEDULED",
      "Marina Lopes 2027-01-14 09:30 SCHEDULED",
    ]);
    await expect(repository.changeSlot(slot!.id, change)).rejects.toMatchObject({ code: "PL001" });
  });

  it("encerra um horário, ou todos os de um paciente, sem esticar o que já tinha fim", async () => {
    await tuesdays();
    await tuesdays();
    const [first] = await repository.listSlots(marina);
    expect(await repository.endSlot(first!.id, "2026-12-28")).toBe(true);
    expect(await repository.endSlot(first!.id, "2027-06-01")).toBe(false);
    expect(await repository.listSlots(marina)).toHaveLength(1);
    expect(await repository.endCustomerSlots(marina, "2026-12-28")).toBe(1);
    expect(await week("2026-12-28", "2027-01-17")).toEqual([]);
  });

  it("de um paciente só", async () => {
    await tuesdays();
    expect(await repository.listBetween(...WEEK, "outro")).toEqual([]);
    expect(await repository.listBetween(...WEEK, marina)).toHaveLength(1);
  });

  it("não entrega os dados de verdade: mexer no resultado não muda a agenda", async () => {
    await tuesdays();
    const [slot] = await repository.listSlots(marina);
    slot!.start_time = "08:00";
    expect(await week()).toEqual(["Marina Lopes 2026-12-29 14:00 SCHEDULED"]);
  });
});
