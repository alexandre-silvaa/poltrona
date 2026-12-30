import type { LocalNoteCopies } from "../repository/create-local-note-copies";
import type { SavedNote, SaveNoteDTO, StoredNote } from "../types/session-note.types";

export type NoteTexts = {
  fieldLabel: string;
  placeholder: string;
  /** Botão, aviso e explicação enquanto é rascunho. */
  finish: string;
  finished: string;
  draftHint: string;
  /** O mesmo depois de concluído. */
  correct: string;
  corrected: string;
  finishedHint: string;
  unsent: string;
  discard: string;
  discardQuestion: string;
  discarded: string;
};

/** O que o editor está escrevendo: a evolução de uma sessão ou a anamnese de um paciente. */
export type NoteTarget = {
  /** Da sessão ou do paciente. Os textos o chamam de `appointmentId` nos dois casos. */
  id: string;
  get: (id: string) => Promise<StoredNote | null>;
  save: (dto: SaveNoteDTO) => Promise<SavedNote>;
  copies: LocalNoteCopies;
  /** Consultas que mostram este texto, para refazer quando o editor fecha. */
  listsKey: readonly unknown[];
  texts: NoteTexts;
};
