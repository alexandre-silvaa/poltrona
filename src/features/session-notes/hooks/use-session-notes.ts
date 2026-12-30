import { moveDay } from "@/features/schedule/lib/week";
import { useAppQuery } from "@/shared/hooks/use-app-query";
import { localNoteCopies } from "../repository/local-note-copies";
import { sessionNoteRepository } from "../repository/session-note.repository";
import type { NoteToWrite } from "../types/session-note.types";
import { noteKeys } from "./note.keys";

/** Mais que isso vira uma lista que só cresce para quem não escreve evolução. */
const DAYS_TO_WRITE = 14;

export function useCustomerNotes(customerId: string) {
  return useAppQuery({
    queryKey: noteKeys.byCustomer(customerId),
    queryFn: () => sessionNoteRepository.listByCustomer(customerId),
  });
}

export function useNoteVersions(appointmentId: string, version: number, enabled: boolean) {
  return useAppQuery({
    queryKey: noteKeys.versions(appointmentId, version),
    queryFn: () => sessionNoteRepository.listVersions(appointmentId),
    enabled,
  });
}

export type PendingNote = NoteToWrite & { hasLocalCopy: boolean };

/** O que falta escrever e, na frente, o que só está guardado neste aparelho, de qualquer data. */
export function useNotesToWrite(today: string) {
  const from = moveDay(today, -DAYS_TO_WRITE);
  return useAppQuery({
    queryKey: noteKeys.toWrite(from, today),
    queryFn: async (): Promise<PendingNote[]> => {
      const localIds = localNoteCopies.ids();
      const [toWrite, onlyHere] = await Promise.all([
        sessionNoteRepository.listToWrite(from, today),
        sessionNoteRepository.listSessions(localIds),
      ]);
      return [
        ...onlyHere.map((session) => ({ ...session, hasDraft: true, hasLocalCopy: true })),
        ...toWrite
          .filter(({ appointmentId }) => !localIds.includes(appointmentId))
          .map((session) => ({ ...session, hasLocalCopy: false })),
      ];
    },
  });
}
