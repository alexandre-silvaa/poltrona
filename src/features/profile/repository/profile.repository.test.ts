import { describe, expect, it } from "vitest";
import { createDemoStore } from "@/features/demo/demo.store";
import { createFakeSupabase, createOpenVault, OWNER } from "../../../../tests/support/fake-supabase";
import type { ProfessionalProfile } from "../types/profile.types";
import { createDemoProfileRepository } from "./profile.demo.repository";
import { createSupabaseProfileRepository } from "./profile.supabase.repository";

const TABLE = "professional_profiles";
const profile: ProfessionalProfile = {
  name: "Clara Exemplo",
  document: "11144477735",
  practice: "PSYCHOLOGY",
  psychologyTitle: "Psicóloga",
  crp: "06/12345",
  isCrpActive: true,
  otherTitle: null,
  otherRegistration: null,
  serviceName: "Sessão de psicoterapia",
};

/** Servidor que guarda uma linha, como a tabela de verdade. */
function serve(initial: string | null) {
  let sealed = initial;
  return createFakeSupabase(({ method, body }) => {
    if (method === "GET") return { rows: sealed === null ? [] : [{ sealed }] };
    sealed = (body as { sealed: string }).sealed;
    return { rows: null, status: 201 };
  });
}

describe("perfil no Supabase", () => {
  it("devolve nulo para quem ainda não preencheu", async () => {
    const { client } = serve(null);
    expect(await createSupabaseProfileRepository(client, await createOpenVault()).get()).toBeNull();
  });

  it("grava só conteúdo cifrado, na linha da conta, e lê de volta", async () => {
    const vault = await createOpenVault();
    const { client, requests, sent } = serve(null);
    const repository = createSupabaseProfileRepository(client, vault);

    await repository.save(profile);

    const saved = requests.at(-1)!;
    expect(saved).toMatchObject({ method: "POST", path: `/${TABLE}`, body: { owner_id: OWNER } });
    expect(Object.keys(saved.body as object).sort()).toEqual(["owner_id", "sealed"]);
    expect(sent()).not.toMatch(/clara|11144477735|12345|psic/i);
    expect(await repository.get()).toEqual({ content: profile });
  });

  it("altera sem perder o que esta versão não conhece", async () => {
    const vault = await createOpenVault();
    const { client, requests } = serve(await vault.seal(TABLE, OWNER, { ...profile, futuro: 1 }));
    await createSupabaseProfileRepository(client, vault).save({ ...profile, crp: null });
    const { sealed } = requests.at(-1)!.body as { sealed: string };
    expect(await vault.unseal(TABLE, OWNER, sealed)).toEqual({ ...profile, crp: null, futuro: 1 });
  });

  it("avisa quando não abre, e não grava por cima", async () => {
    const vault = await createOpenVault();
    const other = await createOpenVault();
    const { client, requests } = serve(await other.seal(TABLE, OWNER, profile));
    const repository = createSupabaseProfileRepository(client, vault);
    expect(await repository.get()).toEqual({ content: null });
    await expect(repository.save(profile)).rejects.toMatchObject({ code: "vault_unreadable" });
    expect(requests.every(({ method }) => method === "GET")).toBe(true);
  });

  it("não envia nada com o cofre trancado", async () => {
    const vault = await createOpenVault();
    vault.lock();
    const { client, requests } = serve(null);
    await expect(createSupabaseProfileRepository(client, vault).save(profile)).rejects.toMatchObject({
      code: "vault_locked",
    });
    expect(requests).toEqual([]);
  });
});

describe("perfil na demonstração", () => {
  it("já vem preenchido, sem documento, e guarda a mudança", async () => {
    const repository = createDemoProfileRepository(createDemoStore("2026-12-29"));
    expect((await repository.get())!.content).toMatchObject({ practice: "PSYCHOANALYSIS", document: null });
    await repository.save(profile);
    expect(await repository.get()).toEqual({ content: profile });
  });
});
