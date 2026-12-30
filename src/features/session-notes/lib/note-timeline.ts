import type { Session } from "@/features/schedule/types/schedule.types";
import { SessionStatus } from "@/shared/types/domain.enums";
import type { CustomerNote } from "../types/session-note.types";
import { isEmptyDocument } from "./note-document";

export type TimelineItem = {
  key: string;
  date: string;
  startTime: string;
  status: SessionStatus;
  note: CustomerNote | null;
  /** Sessão sem evolução, para começar a escrever. */
  session: Session | null;
};

const isWritten = ({ content, finishedAt }: CustomerNote) =>
  !content || !!finishedAt || !isEmptyDocument(content.doc);

/** Evoluções escritas e sessões que ainda não têm uma, da mais nova para a mais antiga. */
export function noteTimeline(notes: CustomerNote[], sessions: Session[]): TimelineItem[] {
  const written = notes.filter(isWritten);
  const withNote = new Set(written.map(({ appointmentId }) => appointmentId));
  const toWrite = sessions.filter(
    ({ appointmentId, status }) =>
      status !== SessionStatus.CANCELED && !(appointmentId && withNote.has(appointmentId)),
  );
  return [
    ...written.map((note) => ({ key: note.appointmentId, ...note.session, note, session: null })),
    ...toWrite.map((session) => ({
      key: session.key,
      date: session.date,
      startTime: session.startTime,
      status: session.status,
      note: null,
      session,
    })),
  ].sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`));
}
