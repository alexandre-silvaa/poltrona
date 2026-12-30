import type { DemoStore } from "@/features/demo/demo.store";
import type { Appointment } from "@/features/schedule/types/schedule.types";
import { SessionStatus } from "@/shared/types/domain.enums";
import { NoteChangedError } from "../lib/note-changed-error";
import type { NoteSession } from "../types/session-note.types";
import type { SessionNoteRepository } from "./session-note.repository";

/** Repete as regras do banco: versão que sobe sozinha e texto anterior guardado depois de concluída. */
export function createDemoSessionNoteRepository(store: DemoStore): SessionNoteRepository {
  const find = (appointmentId: string) => store.notes.find((note) => note.appointmentId === appointmentId);
  const toSession = (row: Appointment): NoteSession => ({
    appointmentId: row.id,
    customerId: row.customer_id,
    customerName: store.customers.find(({ id }) => id === row.customer_id)!.name,
    date: row.session_date,
    startTime: row.start_time,
    status: row.status as SessionStatus,
  });

  return {
    get: async (appointmentId) => structuredClone(find(appointmentId) ?? null),

    async getSession(appointmentId) {
      const row = store.appointments.find(({ id }) => id === appointmentId);
      if (!row) throw Object.assign(new Error("Sessão não encontrada."), { code: "PGRST116" });
      return toSession(row);
    },

    listSessions: async (appointmentIds) =>
      store.appointments.filter(({ id }) => appointmentIds.includes(id)).map(toSession),

    listByCustomer: async (customerId) =>
      store.appointments
        .filter((row) => row.customer_id === customerId)
        .flatMap((row) => {
          const note = find(row.id);
          const { date, startTime, status } = toSession(row);
          return note ? [{ ...structuredClone(note), session: { date, startTime, status } }] : [];
        }),

    listToWrite: async (from, to) =>
      store.appointments
        .filter(
          (row) =>
            row.status === SessionStatus.DONE &&
            row.session_date >= from &&
            row.session_date <= to &&
            !find(row.id)?.finishedAt,
        )
        .map((row) => ({ ...toSession(row), hasDraft: !!find(row.id) }))
        .sort((a, b) => `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`)),

    listVersions: async (appointmentId) =>
      store.noteVersions
        .filter((version) => version.appointmentId === appointmentId)
        .map(({ version, savedAt, content }) => structuredClone({ version, savedAt, content }))
        .sort((a, b) => b.version - a.version),

    async save({ appointmentId, content, baseVersion, finish }) {
      const now = new Date().toISOString();
      const note = find(appointmentId);
      if ((note?.version ?? null) !== baseVersion) throw new NoteChangedError(structuredClone(note ?? null));

      if (note?.finishedAt) {
        const { version, savedAt, content: previous } = note;
        store.noteVersions.push({ appointmentId, version, savedAt, content: previous });
      }
      const saved = {
        version: (note?.version ?? 0) + 1,
        finishedAt: note?.finishedAt ?? (finish ? now : null),
        savedAt: now,
      };
      const next = { appointmentId, content: structuredClone(content), ...saved };
      if (note) Object.assign(note, next);
      else store.notes.push(next);
      return saved;
    },
  };
}
