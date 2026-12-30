import { describe, expect, it } from "vitest";
import {
  createFakeSupabase,
  createOpenVault,
  OWNER,
  type RecordedRequest,
} from "../../../../tests/support/fake-supabase";
import type { ScheduledSession } from "../types/schedule.types";
import { createSupabaseScheduleRepository } from "./schedule.supabase.repository";

type Vault = Awaited<ReturnType<typeof createOpenVault>>;

const TODAY = "2026-12-29";
const customer = async (vault: Vault, id: string, name: string, is_active = true) => ({
  id,
  is_active,
  sealed: await vault.seal("customers", id, { name, email: null, phone: null, notes: null }),
});
const slot = { id: "s1", customer_id: "c1", start_time: "14:00:00", start_date: "2026-12-01", end_date: null };
const single = {
  id: "a1",
  customer_id: "c2",
  weekly_slot_id: null,
  slot_date: null,
  session_date: "2026-12-30",
  start_time: "09:30:00",
  status: "SCHEDULED",
};

async function setup(reply: (request: RecordedRequest, vault: Vault) => unknown = () => null) {
  const vault = await createOpenVault();
  const fake = createFakeSupabase(async (request) => ({ rows: await reply(request, vault) }));
  return { ...fake, vault, repository: createSupabaseScheduleRepository(fake.client, vault, () => TODAY) };
}

const fromSlot: ScheduledSession = {
  key: "s1:2026-12-29",
  customerId: "c1",
  customerName: "Marina Lopes",
  date: TODAY,
  startTime: "14:00",
  status: "SCHEDULED",
  slotId: "s1",
  slotDate: TODAY,
  appointmentId: null,
};

describe("excluir", () => {
  const alone = { ...fromSlot, key: "a1", slotId: null, slotDate: null, appointmentId: "a1" };

  it("apaga a avulsa e marca o dia do horário fixo", async () => {
    const { repository, requests } = await setup(({ method }) => (method === "DELETE" ? [] : { id: "a9" }));
    await repository.removeSession(alone);
    await repository.removeSession(fromSlot);
    expect(requests[0]).toMatchObject({ method: "DELETE", path: "/appointments" });
    expect(requests[0]!.params.get("id")).toBe("eq.a1");
    expect(requests[1]).toMatchObject({
      method: "POST",
      body: { weekly_slot_id: "s1", slot_date: TODAY, status: "DELETED" },
    });
  });

  it("diz que há evolução quando o banco não deixa apagar", async () => {
    const vault = await createOpenVault();
    const { client } = createFakeSupabase(() => ({ rows: { code: "23503", message: "fk" }, status: 409 }));
    const repository = createSupabaseScheduleRepository(client, vault, () => TODAY);
    await expect(repository.removeSession(alone)).rejects.toMatchObject({ code: "PL004" });
  });
});

describe("ler a agenda", () => {
  it("junta o horário fixo e as avulsas, com o nome aberto no navegador", async () => {
    const { repository, requests, sent } = await setup(async ({ path }, vault) =>
      path === "/weekly_slots"
        ? [{ ...slot, customer: await customer(vault, "c1", "Marina Lopes") }]
        : [{ ...single, customer: await customer(vault, "c2", "Bento Luz") }],
    );

    const sessions = await repository.listBetween("2026-12-28", "2027-01-03");

    expect(sessions).toEqual([
      fromSlot,
      expect.objectContaining({ customerName: "Bento Luz", startTime: "09:30", appointmentId: "a1" }),
    ]);
    expect(sent()).not.toMatch(/marina|bento/i);
    // Traz também as que saíram desta semana, senão elas apareceriam nas duas.
    expect(requests.find(({ path }) => path === "/appointments")!.params.get("or")).toBe(
      "(and(session_date.gte.2026-12-28,session_date.lte.2027-01-03),and(slot_date.gte.2026-12-28,slot_date.lte.2027-01-03))",
    );
  });

  it("de um paciente só, pede só os dele", async () => {
    const { repository, requests } = await setup(() => []);
    await repository.listBetween("2026-12-28", "2027-01-03", "c1");
    expect(requests.map(({ params }) => params.get("customer_id"))).toEqual(["eq.c1", "eq.c1"]);
  });

  it("esconde o que estava marcado para um paciente inativo, e mantém o que passou", async () => {
    const { repository } = await setup(async ({ path }, vault) => {
      if (path === "/weekly_slots") return [];
      const inactive = await customer(vault, "c2", "Bento Luz", false);
      return [
        { ...single, customer: inactive },
        { ...single, id: "a2", session_date: "2026-12-28", customer: inactive },
        { ...single, id: "a3", status: "CANCELED", customer: inactive },
      ];
    });
    const sessions = await repository.listBetween("2026-12-28", "2027-01-03");
    expect(sessions.map(({ appointmentId }) => appointmentId)).toEqual(["a2", "a3"]);
  });

  it("para se o cofre estiver trancado", async () => {
    const { repository, vault } = await setup(async ({ path }, open) => {
      const rows = path === "/weekly_slots" ? [{ ...slot, customer: await customer(open, "c1", "Marina") }] : [];
      if (path === "/weekly_slots") vault.lock();
      return rows;
    });
    await expect(repository.listBetween("2026-12-28", "2027-01-03")).rejects.toMatchObject({ code: "vault_locked" });
  });

  it("lista só os horários fixos que ainda valem", async () => {
    const { repository } = await setup(() => [
      slot,
      { ...slot, id: "hoje", end_date: TODAY },
      { ...slot, id: "terminou", end_date: "2026-12-28" },
      { ...slot, id: "nunca começou", start_date: "2027-02-02", end_date: "2027-02-01" },
    ]);
    const slots = await repository.listSlots("c1");
    expect(slots.map(({ id, start_time }) => `${id} ${start_time}`)).toEqual(["s1 14:00", "hoje 14:00"]);
  });
});

describe("gravar a agenda", () => {
  it("a sessão do horário fixo vira uma linha só, identificada pelo dia original", async () => {
    const { repository, requests } = await setup(() => ({ id: "a9" }));
    expect(await repository.saveSession(fromSlot, { status: "DONE" })).toBe("a9");
    await repository.saveSession(fromSlot, { date: "2026-12-30", startTime: "10:00" });

    const base = { owner_id: OWNER, customer_id: "c1", weekly_slot_id: "s1", slot_date: TODAY };
    expect(requests.map(({ method, params }) => [method, params.get("on_conflict")])).toEqual([
      ["POST", "weekly_slot_id,slot_date"],
      ["POST", "weekly_slot_id,slot_date"],
    ]);
    expect(requests.map(({ body }) => body)).toEqual([
      { ...base, session_date: TODAY, start_time: "14:00", status: "DONE" },
      { ...base, session_date: "2026-12-30", start_time: "10:00", status: "SCHEDULED" },
    ]);
  });

  it("a que já tem linha manda só o que mudou, para não desfazer o que outro aparelho marcou", async () => {
    const { repository, requests } = await setup(() => ({ id: "a1" }));
    const session = { ...fromSlot, appointmentId: "a1" };
    expect(await repository.saveSession(session, { startTime: "10:00" })).toBe("a1");
    expect(requests).toMatchObject([{ method: "PATCH", body: { start_time: "10:00" } }]);
    expect(requests[0]!.params.get("id")).toBe("eq.a1");
  });

  it("cria sessão avulsa e horário fixo na conta aberta", async () => {
    const { repository, requests } = await setup();
    await repository.createSession({ customerId: "c1", date: TODAY, startTime: "10:00" });
    await repository.createSlot({ customerId: "c1", startDate: TODAY, startTime: "10:00" });
    expect(requests.map(({ path, body }) => ({ path, body }))).toEqual([
      {
        path: "/appointments",
        body: { owner_id: OWNER, customer_id: "c1", session_date: TODAY, start_time: "10:00" },
      },
      {
        path: "/weekly_slots",
        body: { owner_id: OWNER, customer_id: "c1", start_date: TODAY, start_time: "10:00" },
      },
    ]);
  });

  it("muda o horário fixo em uma chamada só", async () => {
    const { repository, requests } = await setup();
    await repository.changeSlot("s1", { lastDate: "2027-01-04", startDate: "2027-01-07", startTime: "09:30" });
    expect(requests).toMatchObject([
      {
        path: "/rpc/change_weekly_slot",
        body: {
          p_slot_id: "s1",
          p_last_date: "2027-01-04",
          p_start_date: "2027-01-07",
          p_start_time: "09:30",
        },
      },
    ]);
  });

  it("encerrar nunca estica um horário que já tinha fim", async () => {
    const { repository, requests } = await setup(() => [{ id: "s1" }, { id: "s2" }]);
    expect(await repository.endSlot("s1", TODAY)).toBe(true);
    expect(await repository.endCustomerSlots("c1", TODAY)).toBe(2);
    expect(requests.map(({ params }) => [params.get("id"), params.get("customer_id"), params.get("or")])).toEqual([
      ["eq.s1", null, "(end_date.is.null,end_date.gt.2026-12-29)"],
      [null, "eq.c1", "(end_date.is.null,end_date.gt.2026-12-29)"],
    ]);
    expect(requests[0]!.body).toEqual({ end_date: TODAY });
  });

  it("encerrar conta quando o horário já terminava antes", async () => {
    const { repository } = await setup(() => []);
    expect(await repository.endSlot("s1", TODAY)).toBe(false);
  });
});
