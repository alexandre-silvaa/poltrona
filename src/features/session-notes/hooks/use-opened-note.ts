import { useAppQuery } from "@/shared/hooks/use-app-query";
import { localNoteCopies } from "../repository/local-note-copies";
import { sessionNoteRepository } from "../repository/session-note.repository";
import { noteKeys } from "./note.keys";

/** Gravações que seguem depois de a tela fechar. */
const leaving = new Map<string, Promise<void>>();

export function waitWhileLeaving(appointmentId: string, work: Promise<void>) {
  leaving.set(appointmentId, work);
  void work.finally(() => {
    if (leaving.get(appointmentId) === work) leaving.delete(appointmentId);
  });
}

/** O ponto de partida do editor: a sessão, o que está salvo e o que ficou neste aparelho. */
export function useOpenedNote(appointmentId: string) {
  return useAppQuery({
    queryKey: noteKeys.opened(appointmentId),
    queryFn: async () => {
      // Reabrir na mesma hora leria a versão de antes da última gravação.
      await leaving.get(appointmentId);
      const [session, saved, copy] = await Promise.all([
        sessionNoteRepository.getSession(appointmentId),
        sessionNoteRepository.get(appointmentId),
        localNoteCopies.read(appointmentId),
      ]);
      return { session, saved, copy };
    },
    // Lida de novo a cada abertura, e nunca trocada no meio da escrita.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
  });
}

export type OpenedNote = NonNullable<ReturnType<typeof useOpenedNote>["data"]>;
