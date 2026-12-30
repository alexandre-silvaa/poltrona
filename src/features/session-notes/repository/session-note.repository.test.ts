import { describe, expect, it } from "vitest";
import { createDemoStore } from "@/features/demo/demo.store";
import {
  createFakeSupabase,
  createOpenVault,
  OWNER,
  type RecordedRequest,
} from "../../../../tests/support/fake-supabase";
import { isEmptyDocument } from "../lib/note-document";
import type { NoteContent } from "../types/session-note.types";
import { createLocalNoteCopies } from "./create-local-note-copies";
import { createDemoSessionNoteRepository } from "./session-note.demo.repository";
import { createSupabaseSessionNoteRepository } from "./session-note.supabase.repository";

type Vault = Awaited<ReturnType<typeof createOpenVault>>;

const AT = "2026-12-29T18:00:00+00:00";
const TABLE = "session_notes";
const written = (text: string): NoteContent => ({
  doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] },
});
const customer = async (vault: Vault, id: string, name: string) => ({
  id,
  sealed: await vault.seal("customers", id, { name, email: null, phone: null, notes: null }),
});
const row = async (vault: Vault, id: string, text: string, change: object = {}) => ({
  appointment_id: id,
  sealed: await vault.seal(TABLE, id, written(text)),
  version: 2,
  finished_at: null,
  saved_at: AT,
  ...change,
});

async function setup(reply: (request: RecordedRequest, vault: Vault) => unknown) {
  const vault = await createOpenVault();
  const fake = createFakeSupabase(async (request) => {
    const answer = await reply(request, vault);
    return answer instanceof Response ? { rows: await answer.json(), status: answer.status } : { rows: answer };
  });
  return { ...fake, vault, repository: createSupabaseSessionNoteRepository(fake.client, vault) };
}
const failure = (status: number, code: string) => new Response(JSON.stringify({ code, message: code }), { status });

describe("gravar a evolução", () => {
  it("a primeira vez cria, só com conteúdo cifrado, na conta aberta", async () => {
    const { repository, requests, sent, vault } = await setup(() => [{ version: 1, finished_at: null, saved_at: AT }]);
    const saved = await repository.save({ appointmentId: "a1", content: written("Falou da irmã"), baseVersion: null });

    expect(saved).toEqual({ version: 1, finishedAt: null, savedAt: AT });
    expect(requests).toMatchObject([{ method: "POST", path: `/${TABLE}` }]);
    const body = requests[0]!.body as { sealed: string };
    expect(body).toEqual({ appointment_id: "a1", owner_id: OWNER, sealed: body.sealed });
    expect(sent()).not.toMatch(/irmã|paragraph/i);
    expect(await vault.unseal(TABLE, "a1", body.sealed)).toEqual(written("Falou da irmã"));
  });

  it("depois altera só a versão de que partiu", async () => {
    const { repository, requests } = await setup(() => [{ version: 4, finished_at: AT, saved_at: AT }]);
    const saved = await repository.save({ appointmentId: "a1", content: written("b"), baseVersion: 3, finish: true });

    expect(saved).toMatchObject({ version: 4, finishedAt: AT });
    expect(requests[0]).toMatchObject({ method: "PATCH" });
    expect(requests[0]!.params.get("appointment_id")).toBe("eq.a1");
    expect(requests[0]!.params.get("version")).toBe("eq.3");
    expect(Object.keys(requests[0]!.body as object).sort()).toEqual(["finished_at", "sealed"]);
  });

  it.each<[string, number | null, () => unknown]>([
    ["ao alterar", 1, () => []],
    ["ao criar", null, () => failure(409, "23505")],
  ])("avisa se mudou em outro lugar, %s", async (_, baseVersion, reply) => {
    const { repository } = await setup((request, vault) =>
      request.method === "GET" ? row(vault, "a1", "de outro aparelho").then((saved) => [saved]) : reply(),
    );
    await expect(
      repository.save({ appointmentId: "a1", content: written("meu"), baseVersion }),
    ).rejects.toMatchObject({ code: "note_changed" });
  });

  it("se a resposta anterior se perdeu, reconhece o próprio texto", async () => {
    const { repository } = await setup((request, vault) =>
      request.method === "GET" ? row(vault, "a1", "meu").then((saved) => [saved]) : [],
    );
    const dto = { appointmentId: "a1", content: written("meu"), baseVersion: 1 };
    expect(await repository.save(dto)).toMatchObject({ version: 2 });
    // O texto chegou, mas a conclusão não.
    await expect(repository.save({ ...dto, finish: true })).rejects.toMatchObject({ code: "note_changed" });
  });

  it("não envia nada com o cofre trancado", async () => {
    const { repository, requests, vault } = await setup(() => []);
    vault.lock();
    await expect(
      repository.save({ appointmentId: "a1", content: written("x"), baseVersion: null }),
    ).rejects.toMatchObject({ code: "vault_locked" });
    expect(requests).toEqual([]);
  });
});

describe("ler a evolução", () => {
  it("abre a da sessão, ou nulo se ainda não existe", async () => {
    const found = await setup((_, vault) => row(vault, "a1", "Falou").then((saved) => [saved]));
    expect(await found.repository.get("a1")).toEqual({
      appointmentId: "a1",
      content: written("Falou"),
      version: 2,
      finishedAt: null,
      savedAt: AT,
    });
    expect(await (await setup(() => [])).repository.get("a1")).toBeNull();
  });

  it("a que não abre vem sem conteúdo, sem derrubar as outras", async () => {
    const other = await createOpenVault();
    const appointments = { customer_id: "c1", session_date: "2026-12-29", start_time: "14:00:00", status: "DONE" };
    const { repository, requests } = await setup(async (_, vault) => [
      await row(other, "a1", "de outra chave", { appointments }),
      await row(vault, "a2", "Falou", { appointments }),
    ]);
    const notes = await repository.listByCustomer("c1");
    expect(notes.map(({ content }) => content)).toEqual([null, written("Falou")]);
    expect(notes[1]!.session).toEqual({ date: "2026-12-29", startTime: "14:00", status: "DONE" });
    expect(requests[0]!.params.get("appointments.customer_id")).toBe("eq.c1");
  });

  it("lista o que falta escrever, com o nome aberto só no navegador", async () => {
    const session = { session_date: "2026-12-28", start_time: "14:00:00", status: "DONE" };
    const { repository, requests, sent } = await setup(async ({ path }, vault) => {
      if (path === `/${TABLE}`) {
        return [
          { appointment_id: "a1", finished_at: AT },
          { appointment_id: "a2", finished_at: null },
        ];
      }
      const marina = await customer(vault, "c1", "Marina Lopes");
      return [
        { ...session, id: "a1", customer: marina },
        { ...session, id: "a2", customer: marina },
        { ...session, id: "a3", session_date: "2026-12-29", customer: marina },
      ];
    });

    const list = await repository.listToWrite("2026-12-16", "2026-12-29");

    expect(list.map(({ appointmentId, customerName, hasDraft }) => [appointmentId, customerName, hasDraft])).toEqual([
      ["a3", "Marina Lopes", false],
      ["a2", "Marina Lopes", true],
    ]);
    expect(requests.find(({ path }) => path === "/appointments")!.params.get("status")).toBe("eq.DONE");
    expect(sent()).not.toMatch(/marina/i);
  });

  it("busca as sessões das cópias deste aparelho, sem contar as que não existem mais", async () => {
    const { repository, requests } = await setup(async (_, vault) => [
      {
        id: "a1",
        session_date: "2026-12-29",
        start_time: "14:00:00",
        status: "DONE",
        customer: await customer(vault, "c1", "Marina Lopes"),
      },
    ]);
    expect(await repository.listSessions([])).toEqual([]);
    expect(requests).toEqual([]);
    expect(await repository.listSessions(["a1", "apagada"])).toMatchObject([{ appointmentId: "a1" }]);
    expect(requests[0]!.params.get("id")).toBe("in.(a1,apagada)");
  });

  it("traz a sessão e as versões anteriores, da mais nova para a mais antiga", async () => {
    const { repository, requests } = await setup(async ({ path }, vault) =>
      path === "/appointments"
        ? {
            id: "a1",
            session_date: "2026-12-29",
            start_time: "14:30:00",
            status: "DONE",
            customer: await customer(vault, "c1", "Marina Lopes"),
          }
        : [{ version: 2, saved_at: AT, sealed: await vault.seal(TABLE, "a1", written("antes")) }],
    );
    expect(await repository.getSession("a1")).toEqual({
      appointmentId: "a1",
      customerId: "c1",
      customerName: "Marina Lopes",
      date: "2026-12-29",
      startTime: "14:30",
      status: "DONE",
    });
    expect(await repository.listVersions("a1")).toEqual([{ version: 2, savedAt: AT, content: written("antes") }]);
    expect(requests.at(-1)!.params.get("order")).toBe("version.desc");
  });
});

describe("na demonstração", () => {
  it("busca só as sessões que existem", async () => {
    const store = createDemoStore("2026-12-30");
    const repository = createDemoSessionNoteRepository(store);
    const { id } = store.appointments[0]!;
    expect(await repository.listSessions([id, "apagada"])).toMatchObject([{ appointmentId: id }]);
  });
});

describe("cópia neste aparelho", () => {
  const createStorage = () => {
    const items = new Map<string, string>();
    return {
      items,
      get length() {
        return items.size;
      },
      key: (index: number) => [...items.keys()][index] ?? null,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    };
  };

  it("fica cifrada, uma por sessão, e some quando o servidor confirma", async () => {
    const vault = await createOpenVault();
    const storage = createStorage();
    const copies = createLocalNoteCopies(vault, () => storage);
    const copy = { content: written("Falou da irmã"), baseVersion: 3 };

    const sealed = await copies.seal("a1", copy);
    copies.write("a1", sealed);

    expect([...storage.items.entries()].join()).not.toMatch(/irmã/);
    expect(await copies.read("a1")).toEqual({ ...copy, sealed });
    expect(copies.ids()).toEqual(["a1"]);

    copies.drop("a1", "outra cópia, mais nova");
    expect(copies.ids()).toEqual(["a1"]);
    copies.drop("a1", sealed);
    expect(await copies.read("a1")).toBeNull();
  });

  it("não aparece para outra conta no mesmo navegador", async () => {
    const storage = createStorage();
    const mine = createLocalNoteCopies(await createOpenVault(), () => storage);
    mine.write("a1", await mine.seal("a1", { content: written("x"), baseVersion: null }));
    const other = createLocalNoteCopies(await createOpenVault("outra-conta"), () => storage);
    expect(other.ids()).toEqual([]);
    expect(await other.read("a1")).toBeNull();
  });

  it("sem armazenamento no navegador, não quebra", async () => {
    const copies = createLocalNoteCopies(await createOpenVault(), () => {
      throw new Error("bloqueado");
    });
    copies.write("a1", "x");
    copies.drop("a1", "x");
    expect(copies.ids()).toEqual([]);
    expect(await copies.read("a1")).toBeNull();
  });
});

describe.each(["2026-12-28", "2026-12-30", "2027-02-28"])("evoluções da demonstração em %s", (today) => {
  const setupDemo = () => {
    const store = createDemoStore(today);
    return { store, repository: createDemoSessionNoteRepository(store) };
  };
  const from = "2026-01-01";

  it("tem histórico escrito, um rascunho e algo para escrever", async () => {
    const { store, repository } = setupDemo();
    const marina = store.customers.find(({ name }) => name === "Marina Lopes")!;
    const notes = await repository.listByCustomer(marina.id);
    expect(notes.length).toBeGreaterThanOrEqual(8);
    expect(notes.every(({ content }) => !isEmptyDocument(content!.doc))).toBe(true);

    const toWrite = await repository.listToWrite(from, today);
    expect(toWrite.length).toBeGreaterThanOrEqual(2);
    expect(toWrite.length).toBeLessThanOrEqual(4);
    expect(toWrite.filter(({ hasDraft }) => hasDraft)).toHaveLength(1);
  });

  it("segue as regras do banco: versão, conclusão e histórico", async () => {
    const { repository } = setupDemo();
    const { appointmentId } = (await repository.listToWrite(from, today)).find(({ hasDraft }) => !hasDraft)!;
    const save = (text: string, baseVersion: number | null, finish = false) =>
      repository.save({ appointmentId, content: written(text), baseVersion, finish });

    expect(await save("um", null)).toMatchObject({ version: 1, finishedAt: null });
    await expect(save("outro", null)).rejects.toMatchObject({ code: "note_changed" });
    const finished = await save("dois", 1, true);
    expect(finished).toMatchObject({ version: 2, finishedAt: expect.any(String) });
    expect(await repository.listVersions(appointmentId)).toEqual([]);
    expect(await save("três", 2)).toMatchObject({ version: 3, finishedAt: finished.finishedAt });
    expect(await repository.listVersions(appointmentId)).toMatchObject([{ version: 2, content: written("dois") }]);
    expect(await repository.get(appointmentId)).toMatchObject({ content: written("três") });
    expect(await repository.getSession(appointmentId)).toMatchObject({ appointmentId, status: "DONE" });
  });

  it("não entrega o texto de verdade: mexer no resultado não muda o guardado", async () => {
    const { store, repository } = setupDemo();
    const id = store.notes[0]!.appointmentId;
    (await repository.get(id))!.content!.doc.content = [];
    expect(isEmptyDocument((await repository.get(id))!.content!.doc)).toBe(false);
  });
});
