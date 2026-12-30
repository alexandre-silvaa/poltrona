import type { NoteTarget } from "@/features/session-notes/lib/note-target";
import { anamnesisKeys } from "../hooks/anamnesis.keys";
import { anamnesisRepository } from "../repository/anamnesis.repository";
import { localAnamnesisCopies } from "../repository/local-anamnesis-copies";

export const anamnesisTarget = (customerId: string): NoteTarget => ({
  id: customerId,
  get: anamnesisRepository.get,
  save: anamnesisRepository.save,
  copies: localAnamnesisCopies,
  listsKey: anamnesisKeys.all,
  texts: {
    fieldLabel: "Texto da anamnese",
    placeholder: "Escreva ou cole a anamnese aqui.",
    finish: "Salvar anamnese",
    finished: "Anamnese salva.",
    draftHint: "Enquanto você escreve, o rascunho é salvo sozinho. Salve quando terminar.",
    correct: "Salvar mudanças",
    corrected: "Anamnese salva.",
    finishedHint: "As mudanças só valem quando você salvar. O texto anterior não fica guardado.",
    unsent: "Mudanças ainda não salvas.",
    discard: "Descartar mudanças",
    discardQuestion: "Descartar as mudanças?",
    discarded: "Mudanças descartadas.",
  },
});
