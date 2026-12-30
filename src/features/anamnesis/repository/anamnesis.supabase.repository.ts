import type { SupabaseClient } from "@supabase/supabase-js";
import { NoteChangedError } from "@/features/session-notes/lib/note-changed-error";
import { sameContent } from "@/features/session-notes/lib/note-document";
import type {
  NoteContent,
  SavedNote,
  SaveNoteDTO,
  StoredNote,
} from "@/features/session-notes/types/session-note.types";
import type { Database } from "@/shared/@types/database.types";
import type { VaultSession } from "@/shared/vault/vault-session";

const TABLE = "customer_anamneses";
const SAVED = "version, finished_at, saved_at";

type SavedRow = { version: number; finished_at: string | null; saved_at: string };
const toSaved = (row: SavedRow): SavedNote => ({
  version: row.version,
  finishedAt: row.finished_at,
  savedAt: row.saved_at,
});

/** Anamneses no Supabase, uma por paciente. O `appointmentId` dos textos aqui é o id do paciente. */
export function createSupabaseAnamnesisRepository(client: SupabaseClient<Database>, vault: VaultSession) {
  async function get(customerId: string): Promise<StoredNote | null> {
    const { data, error } = await client
      .from(TABLE)
      .select(`sealed, ${SAVED}`)
      .eq("customer_id", customerId)
      .maybeSingle();
    if (error) throw error;
    return (
      data && {
        appointmentId: customerId,
        content: await vault.tryUnseal<NoteContent>(TABLE, customerId, data.sealed),
        ...toSaved(data),
      }
    );
  }

  return {
    get,

    /** Só grava por cima da versão de que o texto partiu. */
    async save({ appointmentId: customerId, content, baseVersion, finish }: SaveNoteDTO): Promise<SavedNote> {
      const values = {
        sealed: await vault.seal(TABLE, customerId, content),
        ...(finish ? { finished_at: new Date().toISOString() } : null),
      };
      const { data, error } =
        baseVersion === null
          ? await client
              .from(TABLE)
              .insert({ customer_id: customerId, owner_id: vault.ownerId(), ...values })
              .select(SAVED)
          : await client
              .from(TABLE)
              .update(values)
              .eq("customer_id", customerId)
              .eq("version", baseVersion)
              .select(SAVED);
      if (error && error.code !== "23505") throw error;
      if (data?.[0]) return toSaved(data[0]);

      const current = await get(customerId);
      // A gravação anterior chegou e só a resposta se perdeu: não há o que refazer.
      const isDone = current?.content && sameContent(current.content, content) && (!finish || current.finishedAt);
      if (isDone) return { version: current.version, finishedAt: current.finishedAt, savedAt: current.savedAt };
      throw new NoteChangedError(current);
    },
  };
}
