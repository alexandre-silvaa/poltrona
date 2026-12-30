import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LocalNoteCopy, NoteContent, SavedNote, SaveNoteDTO } from "../types/session-note.types";
import { createNoteAutosave } from "./note-autosave";
import { NoteChangedError } from "./note-changed-error";
import { EMPTY_DOCUMENT } from "./note-document";

const written = (text: string): NoteContent => ({
  doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] },
});

/** Como sai daqui: com a marca desta abertura do editor. */
const mine = (text: string): NoteContent => ({ ...written(text), writer: "eu" });

/** Aparelho e servidor de mentira. A cópia fica legível para o teste conferir. */
function setup(options: Partial<Parameters<typeof createNoteAutosave>[0]> = {}) {
  const local = new Map<string, string>();
  const sent: SaveNoteDTO[] = [];
  let version = options.baseVersion ?? 0;
  const server = {
    reply: async (dto: SaveNoteDTO): Promise<SavedNote> => {
      version += 1;
      return { version, finishedAt: dto.finish ? "fim" : null, savedAt: `gravação ${version}` };
    },
  };
  const autosave = createNoteAutosave({
    appointmentId: "a1",
    writer: "eu",
    content: { doc: EMPTY_DOCUMENT },
    baseVersion: null,
    sendsAlone: true,
    isRestored: false,
    sealedCopy: null,
    savedAt: null,
    save: (dto) => {
      sent.push(structuredClone(dto));
      return server.reply(dto);
    },
    copies: {
      seal: async (_, copy: LocalNoteCopy) => JSON.stringify(copy),
      write: (id, sealed) => !!local.set(id, sealed),
      drop: (id, sealed) => void (local.get(id) === sealed && local.delete(id)),
    },
    ...options,
  });
  if (options.sealedCopy) local.set("a1", options.sealedCopy);
  autosave.enter();
  const copy = () => (local.has("a1") ? (JSON.parse(local.get("a1")!) as LocalNoteCopy) : null);
  return { autosave, server, sent, local, copy };
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("salvar o rascunho sozinho", () => {
  it("guarda no aparelho quase na hora, e no servidor em seguida", async () => {
    const { autosave, sent, copy } = setup();
    autosave.change(written("Chegou"));
    expect(autosave.getState()).toEqual({ kind: "saving" });
    await wait(300);
    expect(copy()).toEqual({ content: mine("Chegou"), baseVersion: null });
    expect(sent).toEqual([]);

    await wait(5000);
    expect(sent).toEqual([{ appointmentId: "a1", content: mine("Chegou"), baseVersion: null, finish: false }]);
    expect(autosave.getState()).toEqual({ kind: "saved", at: "gravação 1" });
    expect(copy()).toBeNull();
  });

  it("quem escreve sem parar também é salvo", async () => {
    const { autosave, sent } = setup();
    for (let i = 1; i <= 60; i += 1) {
      autosave.change(written(`palavra ${i}`));
      await wait(200);
    }
    expect(sent.length).toBeGreaterThanOrEqual(2);
    await wait(5000);
    expect(sent.at(-1)!.content).toEqual(mine("palavra 60"));
    expect(sent.map(({ baseVersion }) => baseVersion)).toEqual([null, ...sent.slice(1).map((_, i) => i + 1)]);
  });

  it("o que foi escrito durante a gravação vai na próxima, uma de cada vez", async () => {
    const { autosave, server, sent, copy } = setup();
    const replies: ((saved: SavedNote) => void)[] = [];
    server.reply = () => new Promise((resolve) => void replies.push(resolve));

    autosave.change(written("um"));
    await wait(5000);
    autosave.change(written("um dois"));
    await wait(20_000);
    expect(sent).toHaveLength(1);

    replies[0]!({ version: 1, finishedAt: null, savedAt: "x" });
    await wait(0);
    expect(autosave.getState()).toEqual({ kind: "saving" });
    expect(copy()!.content).toEqual(mine("um dois"));
    await wait(5000);
    expect(sent[1]).toMatchObject({ content: mine("um dois"), baseVersion: 1 });
  });

  it("não cria evolução de um texto que ficou vazio", async () => {
    const { autosave, sent, copy } = setup();
    autosave.change(written("a"));
    await wait(400);
    autosave.change({ doc: EMPTY_DOCUMENT });
    await wait(6000);
    expect(sent).toEqual([]);
    expect(copy()).toBeNull();
    expect(autosave.getState()).toEqual({ kind: "idle" });
  });
});

describe("quando algo dá errado", () => {
  it("servidor fora: avisa, mantém a cópia e tenta de novo", async () => {
    const { autosave, server, sent, copy } = setup();
    const works = server.reply;
    server.reply = () => Promise.reject(new Error("sem rede"));
    autosave.change(written("Chegou"));
    await wait(5000);
    expect(autosave.getState()).toEqual({ kind: "failed" });
    expect(copy()!.content).toEqual(mine("Chegou"));

    await wait(15_000);
    expect(sent).toHaveLength(2);
    server.reply = works;
    autosave.retry();
    await wait(0);
    expect(autosave.getState()).toMatchObject({ kind: "saved" });
    expect(copy()).toBeNull();
    await wait(60_000);
    expect(sent).toHaveLength(3);
  });

  it("mudou em outro lugar: para de mandar, mas continua guardando aqui", async () => {
    const { autosave, server, sent, copy } = setup({ baseVersion: 3 });
    const works = server.reply;
    server.reply = () => Promise.reject(new NoteChangedError());
    autosave.change(written("meu"));
    await wait(5000);
    expect(autosave.getState()).toEqual({ kind: "changed" });
    autosave.change(written("meu texto"));
    await wait(60_000);
    expect(sent).toHaveLength(1);
    expect(copy()).toEqual({ content: mine("meu texto"), baseVersion: 3 });

    server.reply = works;
    autosave.rebase(7, written("os dois"));
    await wait(5000);
    expect(sent.at(-1)).toMatchObject({ content: mine("os dois"), baseVersion: 7 });
    expect(copy()).toBeNull();
  });

  it("a resposta se perdeu: segue do próprio texto, sem acusar outro aparelho", async () => {
    const { autosave, server, sent, copy } = setup({ baseVersion: 3 });
    server.reply = () => Promise.reject(new Error("sem rede"));
    autosave.change(written("um"));
    await wait(5000);
    autosave.change(written("um dois"));

    server.reply = async (dto) => {
      if (dto.baseVersion === 3) {
        const current = { appointmentId: "a1", content: mine("um"), version: 4, finishedAt: null, savedAt: "x" };
        throw new NoteChangedError(current);
      }
      return { version: 5, finishedAt: null, savedAt: "depois" };
    };
    await wait(15_000);
    expect(sent.at(-1)).toMatchObject({ content: mine("um dois"), baseVersion: 4 });
    expect(autosave.getState()).toEqual({ kind: "saved", at: "depois" });
    expect(copy()).toBeNull();
  });

  it("avisa quando nem neste aparelho deu para guardar", async () => {
    const { autosave, server } = setup({
      copies: { seal: async () => "x", write: () => false, drop: () => undefined },
    });
    server.reply = () => Promise.reject(new Error("sem rede"));
    autosave.change(written("Chegou"));
    await wait(5000);
    expect(autosave.getState()).toEqual({ kind: "failed", hasNoCopy: true });
  });

  it("cofre trancado: a cópia de instantes atrás fica", async () => {
    const { autosave, copy, server } = setup();
    autosave.change(written("Chegou"));
    await wait(300);
    server.reply = () => Promise.reject(new Error("vault_locked"));
    await autosave.leave();
    expect(copy()!.content).toEqual(mine("Chegou"));
  });
});

describe("sair da tela", () => {
  it("manda o que falta na hora, e depois não insiste", async () => {
    const { autosave, sent, copy, server } = setup();
    autosave.change(written("Chegou"));
    await autosave.leave();
    expect(sent).toHaveLength(1);
    expect(copy()).toBeNull();

    autosave.enter();
    server.reply = () => Promise.reject(new Error("sem rede"));
    autosave.change(written("Chegou bem"));
    await autosave.leave();
    await wait(60_000);
    expect(sent).toHaveLength(2);
    expect(copy()!.content).toEqual(mine("Chegou bem"));
  });

  it("sem mudança, não manda nada", async () => {
    const { autosave, sent } = setup();
    await autosave.leave();
    expect(sent).toEqual([]);
  });

  it("o texto recuperado do aparelho vai para o servidor sem precisar digitar", async () => {
    const { sent } = setup({ content: written("recuperado"), baseVersion: 2, isRestored: true });
    await wait(5000);
    expect(sent).toMatchObject([{ content: mine("recuperado"), baseVersion: 2 }]);
  });
});

describe("cópia que já estava no aparelho ao abrir", () => {
  const left = (text: string) => JSON.stringify({ content: mine(text), baseVersion: 4 });

  it("igual ao que está salvo: sai do aparelho", async () => {
    const { sent, copy } = setup({ content: written("a"), baseVersion: 4, sealedCopy: left("a") });
    await wait(0);
    expect(copy()).toBeNull();
    expect(sent).toEqual([]);
  });

  it("correção descartada logo ao abrir também sai", async () => {
    const saved = { content: written("a"), version: 4, finishedAt: "fim", savedAt: "antes" };
    const { autosave, copy } = setup({
      content: written("ab"),
      baseVersion: 4,
      sendsAlone: false,
      isRestored: true,
      sealedCopy: left("ab"),
    });
    autosave.discard(saved);
    await wait(60_000);
    expect(copy()).toBeNull();
  });

  it("não apaga o que outra aba guardou depois", async () => {
    const { autosave, local } = setup({ content: written("a"), baseVersion: 4, sealedCopy: left("a") });
    local.set("a1", left("de outra aba"));
    autosave.enter();
    await autosave.leave();
    expect(local.get("a1")).toBe(left("de outra aba"));
  });
});

describe("concluir e corrigir", () => {
  it("concluir manda o texto atual, mesmo sem mudança", async () => {
    const { autosave, sent } = setup({ content: written("Chegou"), baseVersion: 2, savedAt: "antes" });
    expect(autosave.getState()).toEqual({ kind: "saved", at: "antes" });
    await autosave.submit({ finish: true });
    expect(sent).toEqual([{ appointmentId: "a1", content: mine("Chegou"), baseVersion: 2, finish: true }]);
  });

  it("concluir espera a gravação em andamento", async () => {
    const { autosave, sent } = setup();
    autosave.change(written("um"));
    const leaving = autosave.leave();
    autosave.change(written("um dois"));
    await autosave.submit({ finish: true });
    await leaving;
    expect(sent.map(({ baseVersion, finish }) => [baseVersion, finish])).toEqual([
      [null, false],
      [1, true],
    ]);
  });

  it("concluir conta a falha a quem chamou, e o texto fica guardado", async () => {
    const { autosave, server, copy } = setup();
    server.reply = () => Promise.reject(new Error("sem rede"));
    autosave.change(written("Chegou"));
    await expect(autosave.submit({ finish: true })).rejects.toThrow("sem rede");
    await wait(300);
    expect(copy()!.content).toEqual(mine("Chegou"));
  });

  it("juntar com uma já concluída vira correção, e espera a pessoa mandar", async () => {
    const { autosave, server, sent } = setup({ baseVersion: 3 });
    server.reply = () => Promise.reject(new NoteChangedError());
    autosave.change(written("meu"));
    await wait(5000);
    autosave.rebase(7, written("os dois"), true);
    await wait(60_000);
    expect(autosave.getState()).toEqual({ kind: "unsent" });
    expect(sent).toHaveLength(1);
  });

  it("depois de concluir, o que se escreve é correção", async () => {
    const { autosave, sent } = setup({ content: written("a"), baseVersion: 1 });
    await autosave.submit({ finish: true });
    autosave.change(written("ab"));
    await wait(60_000);
    expect(autosave.getState()).toEqual({ kind: "unsent" });
    expect(sent).toHaveLength(1);
  });

  it("descartar a correção volta ao salvo e apaga a cópia deste aparelho", async () => {
    const saved = { content: written("a"), version: 4, finishedAt: "fim", savedAt: "antes" };
    const { autosave, sent, copy } = setup({ content: saved.content, baseVersion: 4, sendsAlone: false });
    autosave.change(written("ab"));
    await wait(400);
    expect(copy()).not.toBeNull();
    autosave.discard(saved);
    await wait(60_000);
    await autosave.leave();
    expect(autosave.getState()).toEqual({ kind: "saved", at: "antes" });
    expect(copy()).toBeNull();
    expect(sent).toEqual([]);
  });

  it("a correção só vai para o servidor quando a pessoa manda", async () => {
    const { autosave, sent, copy } = setup({ content: written("a"), baseVersion: 4, sendsAlone: false });
    autosave.change(written("ab"));
    expect(autosave.getState()).toEqual({ kind: "unsent" });
    await wait(60_000);
    await autosave.leave();
    expect(sent).toEqual([]);
    expect(copy()).toEqual({ content: mine("ab"), baseVersion: 4 });

    autosave.enter();
    await autosave.submit();
    expect(sent).toMatchObject([{ content: mine("ab"), baseVersion: 4, finish: false }]);
    expect(copy()).toBeNull();
  });
});
