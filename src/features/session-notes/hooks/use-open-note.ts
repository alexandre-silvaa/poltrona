import { useNavigate } from "react-router-dom";
import { useSaveSession } from "@/features/schedule/hooks/use-schedule-actions";
import type { Session } from "@/features/schedule/types/schedule.types";
import { SessionStatus } from "@/shared/types/domain.enums";
import { notePath } from "../lib/note-path";

/**
 * Abre a evolução de uma sessão. A que ainda estava marcada passa a "Aconteceu":
 * é o que cria a linha a que o texto se liga.
 */
export function useOpenNote() {
  const navigate = useNavigate();
  const saveSession = useSaveSession();

  const openNote = (session: Session) => {
    const { customerId, appointmentId, status } = session;
    if (appointmentId && status !== SessionStatus.SCHEDULED) {
      navigate(notePath(customerId, appointmentId));
      return;
    }
    saveSession.mutate(
      { session, change: { status: SessionStatus.DONE } },
      { onSuccess: (id) => navigate(notePath(customerId, id)) },
    );
  };

  return { openNote, isPending: saveSession.isPending };
}
