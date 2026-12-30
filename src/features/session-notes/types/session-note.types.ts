import type { SessionStatus } from "@/shared/types/domain.enums";

/** Um pedaço do texto, no formato do editor. */
export type NoteNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: NoteNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
};

/** O que vai cifrado. */
export type NoteContent = {
  doc: NoteNode;
  /** De qual abertura do editor veio: separa o próprio texto do que outro aparelho gravou. */
  writer?: string;
};

export type SavedNote = {
  version: number;
  /** Nulo enquanto é rascunho. */
  finishedAt: string | null;
  savedAt: string;
};

export type StoredNote = SavedNote & {
  /** Na anamnese, que usa o mesmo editor, é o id do paciente. */
  appointmentId: string;
  /** Nulo se não abre com a chave do cofre. */
  content: NoteContent | null;
};

export type CustomerNote = StoredNote & {
  session: { date: string; startTime: string; status: SessionStatus };
};

export type NoteVersion = { version: number; savedAt: string; content: NoteContent | null };

export type NoteSession = {
  appointmentId: string;
  customerId: string;
  customerName: string;
  date: string;
  startTime: string;
  status: SessionStatus;
};

export type NoteToWrite = NoteSession & { hasDraft: boolean };

export type SaveNoteDTO = {
  appointmentId: string;
  content: NoteContent;
  /** Versão de que este texto partiu. Nula se a evolução ainda não existia. */
  baseVersion: number | null;
  finish?: boolean;
};

/** Texto que o servidor ainda não confirmou, guardado neste aparelho. */
export type LocalNoteCopy = { content: NoteContent; baseVersion: number | null };

/** `sealed`: como está guardada, para apagar só ela. */
export type OpenedNoteCopy = LocalNoteCopy & { sealed: string };
