import type { VaultSession } from "@/shared/vault/vault-session";
import type { LocalNoteCopy, OpenedNoteCopy } from "../types/session-note.types";

type NoteStorage = Pick<Storage, "length" | "key" | "getItem" | "setItem" | "removeItem">;

type CopyKind = {
  prefix: string;
  /** Entra na cifra: uma cópia daqui não passa por conteúdo do banco, nem o contrário. */
  table: string;
};

const SESSION_NOTE: CopyKind = { prefix: "poltrona-nota:", table: "session_note_copy" };

/**
 * Textos que o servidor ainda não confirmou, cifrados no armazenamento do
 * navegador. Sobrevivem à tranca, à queda da internet e à aba fechada.
 */
export function createLocalNoteCopies(
  vault: VaultSession,
  getStorage: () => NoteStorage,
  { prefix, table }: CopyKind = SESSION_NOTE,
) {
  /** O navegador pode bloquear o armazenamento, ou ele pode estar cheio. */
  function safely<T>(work: (storage: NoteStorage) => T, fallback: T): T {
    try {
      return work(getStorage());
    } catch {
      return fallback;
    }
  }
  const keyOf = (appointmentId: string) => `${prefix}${vault.ownerId()}:${appointmentId}`;
  const keysOf = (storage: NoteStorage) =>
    Array.from({ length: storage.length }, (_, index) => storage.key(index) ?? "");

  return {
    seal: (appointmentId: string, copy: LocalNoteCopy): Promise<string> =>
      vault.seal(table, appointmentId, copy),

    /** Falso se não deu para guardar. */
    write: (appointmentId: string, sealed: string): boolean =>
      safely((storage) => {
        storage.setItem(keyOf(appointmentId), sealed);
        return true;
      }, false),

    /**
     * Apaga só se for a mesma: outra aba pode ter guardado algo mais novo. Funciona
     * com o cofre já trancado, quando a confirmação do servidor chega depois.
     */
    drop: (appointmentId: string, sealed: string): void =>
      safely((storage) => {
        const key = keysOf(storage).find(
          (name) =>
            name.startsWith(prefix) && name.endsWith(`:${appointmentId}`) && storage.getItem(name) === sealed,
        );
        if (key) storage.removeItem(key);
      }, undefined),

    /** Nula se não há, ou se não abre: a cópia é um reforço, e não pode travar a tela. */
    async read(appointmentId: string): Promise<OpenedNoteCopy | null> {
      const sealed = safely((storage) => storage.getItem(keyOf(appointmentId)), null);
      if (sealed === null) return null;
      const copy = await vault.tryUnseal<LocalNoteCopy>(table, appointmentId, sealed);
      return copy && { ...copy, sealed };
    },

    /** Sessões com texto não confirmado, só da conta aberta. */
    ids: (): string[] =>
      safely((storage) => {
        const ownPrefix = keyOf("");
        return keysOf(storage)
          .filter((key) => key.startsWith(ownPrefix))
          .map((key) => key.slice(ownPrefix.length));
      }, []),
  };
}

export type LocalNoteCopies = ReturnType<typeof createLocalNoteCopies>;
