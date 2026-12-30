import { useAppQuery } from "@/shared/hooks/use-app-query";
import { localNoteCopies } from "../repository/local-note-copies";
import { sessionNoteRepository } from "../repository/session-note.repository";
import { noteKeys } from "./note.keys";

/** A sessão tem evolução, nem que seja um rascunho guardado só neste aparelho? */
export function useHasNote(appointmentId: string | null, enabled: boolean) {
  return useAppQuery({
    queryKey: noteKeys.exists(appointmentId),
    queryFn: async () =>
      !!appointmentId &&
      (localNoteCopies.ids().includes(appointmentId) || !!(await sessionNoteRepository.get(appointmentId))),
    enabled,
    staleTime: 0,
    gcTime: 0,
  });
}
