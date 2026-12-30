import { describe, expect, it } from "vitest";
import { createDemoStore } from "@/features/demo/demo.store";
import type { NoteContent } from "@/features/session-notes/types/session-note.types";
import { createFakeSupabase, createOpenVault, OWNER } from "../../../../tests/support/fake-supabase";
import { createDemoAnamnesisRepository } from "./anamnesis.demo.repository";
import { createSupabaseAnamnesisRepository } from "./anamnesis.supabase.repository";

const AT = "2026-12-29T18:00:00+00:00";
const TABLE = "customer_anamneses";
const written = (text: string): NoteContent => ({
  doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] },
});

describe("anamnese no Supabase", () => {
  it("cria só com conteúdo cifrado, amarrado ao paciente", async () => {
    const vault = await createOpenVault();
    const { client, requests, sent } = createFakeSupabase(() => ({
      rows: [{ version: 1, finished_at: null, saved_at: AT }],
    }));
    const saved = await createSupabaseAnamnesisRepository(client, vault).save({
      appointmentId: "c1",
      content: written("Dorme mal desde a mudança"),
      baseVersion: null,
    });
    expect(saved).toEqual({ version: 1, finishedAt: null, savedAt: AT });
    const body = requests[0]!.body as { sealed: string };
    expect(body).toEqual({ customer_id: "c1", owner_id: OWNER, sealed: body.sealed });
    expect(sent()).not.toMatch(/mudança|paragraph/i);
    expect(await vault.unseal(TABLE, "c1", body.sealed)).toEqual(written("Dorme mal desde a mudança"));
  });

  it("não passa por cima do que outro aparelho gravou", async () => {
    const vault = await createOpenVault();
    const other = {
      sealed: await vault.seal(TABLE, "c1", written("Do outro")),
      version: 5,
      finished_at: AT,
      saved_at: AT,
    };
    const { client, requests } = createFakeSupabase(({ method }) => ({ rows: method === "GET" ? [other] : [] }));
    await expect(
      createSupabaseAnamnesisRepository(client, vault).save({
        appointmentId: "c1",
        content: written("Meu"),
        baseVersion: 3,
      }),
    ).rejects.toMatchObject({ code: "note_changed", current: { version: 5, content: written("Do outro") } });
    expect(requests[0]!.params.get("version")).toBe("eq.3");
  });

  it("avisa quando não abre com esta chave", async () => {
    const sealed = await (await createOpenVault()).seal(TABLE, "c1", written("x"));
    const { client } = createFakeSupabase(() => ({
      rows: [{ sealed, version: 1, finished_at: AT, saved_at: AT }],
    }));
    const repository = createSupabaseAnamnesisRepository(client, await createOpenVault());
    expect(await repository.get("c1")).toMatchObject({ content: null, version: 1 });
  });
});

describe("anamnese na demonstração", () => {
  it("guarda uma por paciente e recusa versão antiga", async () => {
    const store = createDemoStore("2026-12-29");
    const repository = createDemoAnamnesisRepository(store);
    const id = store.customers.find(({ name }) => name === "Helena Cruz")!.id;
    expect(await repository.get(id)).toBeNull();
    await repository.save({ appointmentId: id, content: written("a"), baseVersion: null });
    expect(
      await repository.save({ appointmentId: id, content: written("b"), baseVersion: 1, finish: true }),
    ).toMatchObject({ version: 2, finishedAt: expect.any(String) });
    await expect(
      repository.save({ appointmentId: id, content: written("c"), baseVersion: 1 }),
    ).rejects.toMatchObject({ code: "note_changed" });
    expect((await repository.get(id))!.content).toEqual(written("b"));
  });
});
