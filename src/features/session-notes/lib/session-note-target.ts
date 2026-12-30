import { noteKeys } from "../hooks/note.keys";
import { localNoteCopies } from "../repository/local-note-copies";
import { sessionNoteRepository } from "../repository/session-note.repository";
import type { NoteTarget } from "./note-target";

export const sessionNoteTarget = (appointmentId: string): NoteTarget => ({
  id: appointmentId,
  get: sessionNoteRepository.get,
  save: sessionNoteRepository.save,
  copies: localNoteCopies,
  listsKey: noteKeys.lists,
  texts: {
    fieldLabel: "Texto da evolução",
    placeholder: "Escreva a evolução aqui.",
    finish: "Concluir evolução",
    finished: "Evolução concluída.",
    draftHint:
      "Conclua quando terminar. Depois ainda dá para corrigir, e cada correção guarda o texto anterior.",
    correct: "Salvar correção",
    corrected: "Correção salva.",
    finishedHint: "Evolução concluída. Ao salvar uma correção, o texto anterior fica guardado.",
    unsent: "Correção ainda não salva.",
    discard: "Descartar correção",
    discardQuestion: "Descartar a correção?",
    discarded: "Correção descartada.",
  },
});
