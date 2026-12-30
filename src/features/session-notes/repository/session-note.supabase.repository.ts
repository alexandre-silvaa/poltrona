import type { SupabaseClient } from "@supabase/supabase-js";
import { openCustomerContent } from "@/features/customers/repository/customer.content";
import type { Database } from "@/shared/@types/database.types";
import { fetchAll } from "@/shared/infrastructure/supabase/fetch-all";
import { SessionStatus } from "@/shared/types/domain.enums";
import type { VaultSession } from "@/shared/vault/vault-session";
import { NoteChangedError } from "../lib/note-changed-error";
import { sameContent } from "../lib/note-document";
import type {
  CustomerNote,
  NoteContent,
  NoteSession,
  NoteToWrite,
  NoteVersion,
  SavedNote,
  SaveNoteDTO,
  StoredNote,
} from "../types/session-note.types";

/** A cifra é amarrada à sessão, também nas versões: o banco copia a linha antiga como está. */
const TABLE = "session_notes";
const SAVED = "version, finished_at, saved_at";
const NOTE = `appointment_id, sealed, ${SAVED}` as const;
const SESSION = "id, session_date, start_time, status, customer:customers(id, sealed)";

type SavedRow = { version: number; finished_at: string | null; saved_at: string };
type NoteRow = SavedRow & { appointment_id: string; sealed: string };
type SessionRow = {
  id: string;
  session_date: string;
  start_time: string;
  status: string;
  customer: { id: string; sealed: string };
};

const toSaved = (row: SavedRow): SavedNote => ({
  version: row.version,
  finishedAt: row.finished_at,
  savedAt: row.saved_at,
});
const newestFirst = (a: NoteSession, b: NoteSession) =>
  `${b.date} ${b.startTime}`.localeCompare(`${a.date} ${a.startTime}`);

/** Evoluções no Supabase. Data e conclusão vão legíveis; o texto só é aberto aqui. */
export function createSupabaseSessionNoteRepository(client: SupabaseClient<Database>, vault: VaultSession) {
  const open = async (row: NoteRow): Promise<StoredNote> => ({
    appointmentId: row.appointment_id,
    content: await vault.tryUnseal<NoteContent>(TABLE, row.appointment_id, row.sealed),
    ...toSaved(row),
  });

  async function openSessions(rows: SessionRow[]): Promise<NoteSession[]> {
    const customers = new Map(rows.map(({ customer }) => [customer.id, customer]));
    const names = new Map(
      await Promise.all(
        [...customers.values()].map(
          async (row) => [row.id, (await openCustomerContent(vault, row)).name] as const,
        ),
      ),
    );
    return rows.map((row) => ({
      appointmentId: row.id,
      customerId: row.customer.id,
      customerName: names.get(row.customer.id)!,
      date: row.session_date,
      startTime: row.start_time.slice(0, 5),
      status: row.status as SessionStatus,
    }));
  }

  async function get(appointmentId: string): Promise<StoredNote | null> {
    const { data, error } = await client
      .from(TABLE)
      .select(NOTE)
      .eq("appointment_id", appointmentId)
      .maybeSingle();
    if (error) throw error;
    return data && open(data);
  }

  return {
    get,

    async getSession(appointmentId: string): Promise<NoteSession> {
      const { data, error } = await client.from("appointments").select(SESSION).eq("id", appointmentId).single();
      if (error) throw error;
      return (await openSessions([data]))[0]!;
    },

    /** As que não existem mais ficam de fora. */
    async listSessions(appointmentIds: string[]): Promise<NoteSession[]> {
      if (appointmentIds.length === 0) return [];
      const { data, error } = await client.from("appointments").select(SESSION).in("id", appointmentIds);
      if (error) throw error;
      return (await openSessions(data)).sort(newestFirst);
    },

    async listByCustomer(customerId: string): Promise<CustomerNote[]> {
      const rows = await fetchAll((from, to) =>
        client
          .from(TABLE)
          .select(`${NOTE}, appointments!inner(customer_id, session_date, start_time, status)`, { count: "exact" })
          .eq("appointments.customer_id", customerId)
          .order("appointment_id")
          .range(from, to),
      );
      return Promise.all(
        rows.map(async ({ appointments: session, ...row }) => ({
          ...(await open(row)),
          session: {
            date: session.session_date,
            startTime: session.start_time.slice(0, 5),
            status: session.status as SessionStatus,
          },
        })),
      );
    },

    /** Sessões do período que aconteceram e não têm evolução concluída, das mais novas para as mais antigas. */
    async listToWrite(from: string, to: string): Promise<NoteToWrite[]> {
      const [sessions, notes] = await Promise.all([
        fetchAll((first, last) =>
          client
            .from("appointments")
            .select(SESSION, { count: "exact" })
            .eq("status", SessionStatus.DONE)
            .gte("session_date", from)
            .lte("session_date", to)
            .order("id")
            .range(first, last),
        ),
        fetchAll((first, last) =>
          client
            .from(TABLE)
            .select("appointment_id, finished_at, appointments!inner(session_date)", { count: "exact" })
            .gte("appointments.session_date", from)
            .lte("appointments.session_date", to)
            .order("appointment_id")
            .range(first, last),
        ),
      ]);
      const finishedAt = new Map(notes.map((note) => [note.appointment_id, note.finished_at]));
      const open = await openSessions(sessions.filter(({ id }) => !finishedAt.get(id)));
      return open
        .map((session) => ({ ...session, hasDraft: finishedAt.has(session.appointmentId) }))
        .sort(newestFirst);
    },

    async listVersions(appointmentId: string): Promise<NoteVersion[]> {
      const { data, error } = await client
        .from("session_note_versions")
        .select("version, saved_at, sealed")
        .eq("appointment_id", appointmentId)
        .order("version", { ascending: false });
      if (error) throw error;
      return Promise.all(
        data.map(async (row) => ({
          version: row.version,
          savedAt: row.saved_at,
          content: await vault.tryUnseal<NoteContent>(TABLE, appointmentId, row.sealed),
        })),
      );
    },

    /** Só grava por cima da versão de que o texto partiu. */
    async save({ appointmentId, content, baseVersion, finish }: SaveNoteDTO): Promise<SavedNote> {
      const values = {
        sealed: await vault.seal(TABLE, appointmentId, content),
        ...(finish ? { finished_at: new Date().toISOString() } : null),
      };
      const { data, error } =
        baseVersion === null
          ? await client
              .from(TABLE)
              .insert({ appointment_id: appointmentId, owner_id: vault.ownerId(), ...values })
              .select(SAVED)
          : await client
              .from(TABLE)
              .update(values)
              .eq("appointment_id", appointmentId)
              .eq("version", baseVersion)
              .select(SAVED);
      if (error && error.code !== "23505") throw error;
      if (data?.[0]) return toSaved(data[0]);

      const current = await get(appointmentId);
      // A gravação anterior chegou e só a resposta se perdeu: não há o que refazer.
      const isDone = current?.content && sameContent(current.content, content) && (!finish || current.finishedAt);
      if (isDone) return { version: current.version, finishedAt: current.finishedAt, savedAt: current.savedAt };
      throw new NoteChangedError(current);
    },
  };
}
