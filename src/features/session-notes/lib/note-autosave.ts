import type { LocalNoteCopies } from "../repository/create-local-note-copies";
import type { NoteContent, SavedNote, SaveNoteDTO } from "../types/session-note.types";
import { NoteChangedError } from "./note-changed-error";
import { isEmptyDocument } from "./note-document";

const COPY_EVERY_MS = 300;
const SEND_EVERY_MS = 5_000;
const RETRY_AFTER_MS = 15_000;

export type AutosaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; at: string }
  /** Correção que só vai quando a pessoa manda. */
  | { kind: "unsent" }
  /** `hasNoCopy`: nem neste aparelho deu para guardar. */
  | { kind: "failed"; hasNoCopy?: true }
  | { kind: "changed" };

type AutosaveOptions = {
  appointmentId: string;
  /** Marca desta abertura do editor. */
  writer: string;
  content: NoteContent;
  baseVersion: number | null;
  /** Falso em evolução concluída: cada gravação guarda a versão anterior para sempre. */
  sendsAlone: boolean;
  isRestored: boolean;
  /** Cópia que já estava no aparelho ao abrir. */
  sealedCopy: string | null;
  savedAt: string | null;
  save: (dto: SaveNoteDTO) => Promise<SavedNote>;
  copies: Pick<LocalNoteCopies, "seal" | "write" | "drop">;
};

const ignore = () => undefined;

/**
 * Guarda o que está sendo escrito: uma cópia cifrada neste aparelho, quase na
 * hora, e o servidor em seguida. A cópia só sai quando o servidor confirma.
 */
export function createNoteAutosave(options: AutosaveOptions) {
  const { appointmentId, writer, save, copies } = options;
  let { content, sendsAlone, baseVersion } = options;

  // Cada mudança tem um número. O que passa de `confirmed` ainda não está no servidor.
  let revision = options.isRestored ? 1 : 0;
  let confirmed = 0;
  let copy: { sealed: string; revision: number; baseVersion: number | null } | null =
    options.sealedCopy === null ? null : { sealed: options.sealedCopy, revision: 0, baseVersion };
  let isCopyFailing = false;

  let isActive = false;
  let sending: Promise<void> | null = null;
  let copyTimer: ReturnType<typeof setTimeout> | undefined;
  let sendTimer: ReturnType<typeof setTimeout> | undefined;

  const pending = (): AutosaveState => ({ kind: sendsAlone ? "saving" : "unsent" });
  const settled = (at: string | null): AutosaveState => (at ? { kind: "saved", at } : { kind: "idle" });
  let state: AutosaveState = options.isRestored ? pending() : settled(options.savedAt);
  const listeners = new Set<() => void>();
  const setState = (next: AutosaveState) => {
    state = next;
    for (const listener of listeners) listener();
  };

  const isDirty = () => revision > confirmed;
  /** Abrir a tela e não escrever nada não cria uma evolução. */
  const isNothing = () => baseVersion === null && isEmptyDocument(content.doc);

  function dropCopy() {
    if (copy) copies.drop(appointmentId, copy.sealed);
    copy = null;
  }

  async function keepCopy() {
    clearTimeout(copyTimer);
    copyTimer = undefined;
    if (!isDirty() || (copy?.revision === revision && copy.baseVersion === baseVersion)) return;
    if (isNothing()) return dropCopy();

    const next = { revision, baseVersion };
    try {
      const sealed = await copies.seal(appointmentId, { content: { ...content, writer }, baseVersion });
      // Enquanto cifrava, o servidor confirmou, ou uma cópia mais nova passou na frente.
      if (next.revision <= confirmed || (copy && copy.revision > next.revision)) return;
      isCopyFailing = !copies.write(appointmentId, sealed);
      if (!isCopyFailing) copy = { ...next, sealed };
    } catch {
      isCopyFailing = true;
    }
  }

  async function deliver(finish: boolean): Promise<void> {
    if (!finish && isNothing()) {
      confirmed = revision;
      dropCopy();
      return setState({ kind: "idle" });
    }

    const before = state;
    const sentRevision = revision;
    const sent = { ...content, writer };
    if (isDirty()) setState({ kind: "saving" });
    await keepCopy();

    try {
      const saved = await save({ appointmentId, content: sent, baseVersion, finish });
      baseVersion = saved.version;
      confirmed = sentRevision;
      if (saved.finishedAt) sendsAlone = false;
      if (isDirty()) {
        setState(pending());
        // A cópia guardada ainda diz que partiu da versão anterior.
        void keepCopy();
      } else {
        dropCopy();
        setState(settled(saved.savedAt));
      }
    } catch (error) {
      if (error instanceof NoteChangedError) {
        const { current } = error;
        if (current && current.version !== baseVersion && current.content?.writer === writer) {
          // Uma gravação daqui chegou e a resposta se perdeu: segue a partir dela.
          baseVersion = current.version;
          return deliver(finish);
        }
        setState({ kind: "changed" });
      } else if (!isDirty()) {
        setState(before);
      } else if (sendsAlone) {
        setState(isCopyFailing ? { kind: "failed", hasNoCopy: true } : { kind: "failed" });
      } else {
        setState({ kind: "unsent" });
      }
      throw error;
    }
  }

  function send(finish: boolean): Promise<void> {
    clearTimeout(sendTimer);
    sendTimer = undefined;
    const current = deliver(finish).finally(() => {
      sending = null;
      scheduleSend();
    });
    sending = current;
    return current;
  }

  const canSendAlone = () => sendsAlone && !sending && state.kind !== "changed" && isDirty();
  /** A falha já aparece no estado. */
  const sendAlone = async () => {
    if (canSendAlone()) await send(false).catch(ignore);
  };

  function scheduleSend() {
    if (!isActive || sendTimer || !canSendAlone()) return;
    sendTimer = setTimeout(sendAlone, state.kind === "failed" ? RETRY_AFTER_MS : SEND_EVERY_MS);
  }

  function schedule() {
    if (isActive && isDirty()) copyTimer ??= setTimeout(keepCopy, COPY_EVERY_MS);
    scheduleSend();
  }

  /** Guarda e manda na hora o que falta. */
  async function flush() {
    if (sending) {
      await keepCopy();
      await sending?.catch(ignore);
    }
    if (canSendAlone()) await sendAlone();
    else await keepCopy();
  }

  return {
    getState: () => state,

    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },

    change(next: NoteContent) {
      content = next;
      revision += 1;
      if (state.kind !== "failed" && state.kind !== "changed") setState(pending());
      schedule();
    },

    /** Manda o texto atual agora. Ao contrário do automático, conta a falha a quem chamou. */
    async submit({ finish = false } = {}) {
      while (sending) await sending.catch(ignore);
      await send(finish);
    },

    /** Continua a partir do que outro aparelho gravou, com os textos já juntos. */
    rebase(version: number, next: NoteContent, isFinished = false) {
      baseVersion = version;
      sendsAlone = !isFinished;
      content = next;
      revision += 1;
      setState(pending());
      schedule();
    },

    /** Volta ao que está salvo e esquece o que foi escrito por cima. */
    discard(saved: SavedNote & { content: NoteContent }) {
      ({ content, version: baseVersion } = saved);
      revision += 1;
      confirmed = revision;
      dropCopy();
      setState(settled(saved.savedAt));
    },

    retry() {
      if (state.kind === "failed") void sendAlone();
    },

    flush,

    enter() {
      isActive = true;
      // Sobrou de uma gravação confirmada depois que a tela fechou.
      if (!isDirty()) dropCopy();
      schedule();
    },

    async leave() {
      isActive = false;
      clearTimeout(copyTimer);
      clearTimeout(sendTimer);
      copyTimer = sendTimer = undefined;
      await flush();
    },
  };
}

export type NoteAutosave = ReturnType<typeof createNoteAutosave>;
