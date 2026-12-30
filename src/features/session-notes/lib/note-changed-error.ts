import type { StoredNote } from "../types/session-note.types";

/** A evolução foi gravada por outra aba ou aparelho depois que esta foi aberta. */
export class NoteChangedError extends Error {
  readonly code = "note_changed";
  /** O que está guardado agora. */
  readonly current: StoredNote | null;

  constructor(current: StoredNote | null = null) {
    super("note_changed");
    this.name = "NoteChangedError";
    this.current = current;
  }
}
