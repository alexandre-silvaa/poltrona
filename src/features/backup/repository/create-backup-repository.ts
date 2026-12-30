import type { SupabaseClient } from "@supabase/supabase-js";
import type { StoredCustomerContent } from "@/features/customers/types/customer.types";
import type { PaymentContent } from "@/features/payments/types/payment.types";
import type { ProfessionalProfile, StoredProfile } from "@/features/profile/types/profile.types";
import type { NoteContent } from "@/features/session-notes/types/session-note.types";
import type { Database, Json } from "@/shared/@types/database.types";
import { fetchAll } from "@/shared/infrastructure/supabase/fetch-all";
import type { VaultSession } from "@/shared/vault/vault-session";
import {
  isConsistent,
  withNewIds,
  type BackupAnamnesis,
  type BackupContent,
  type BackupCustomer,
  type BackupNote,
  type BackupNoteVersion,
  type BackupPayment,
} from "../lib/backup-content";
import { BackupError } from "../lib/backup-error";

const LOST_CUSTOMER: StoredCustomerContent = {
  name: "Registro que não abriu",
  email: null,
  phone: null,
  notes: null,
};

const LOST_NOTE: NoteContent = {
  doc: {
    type: "doc",
    content: [{ type: "paragraph", content: [{ type: "text", text: "Registro que não abriu" }] }],
  },
};

/** Lê a conta inteira já aberta e grava de volta tudo cifrado com a chave da conta atual. */
export function createBackupRepository(client: SupabaseClient<Database>, vault: VaultSession) {
  async function readCustomers(): Promise<BackupCustomer[]> {
    const rows = await fetchAll((from, to) =>
      client
        .from("customers")
        .select("id, is_active, created_at, sealed", { count: "exact" })
        .order("id")
        .range(from, to),
    );
    return Promise.all(
      rows.map(async ({ sealed, ...row }) => ({
        ...row,
        content: await vault.tryUnseal<StoredCustomerContent>("customers", row.id, sealed),
      })),
    );
  }

  const readPlans = () =>
    fetchAll((from, to) =>
      client
        .from("billing_plans")
        .select(
          "id, customer_id, type, amount, amount_mode, occurrences_per_month, start_date, end_date, is_active, created_at",
          { count: "exact" },
        )
        .order("id")
        .range(from, to),
    );

  async function readPayments(): Promise<BackupPayment[]> {
    const rows = await fetchAll((from, to) =>
      client
        .from("payments")
        .select(
          "id, customer_id, billing_plan_id, amount, due_date, paid_at, status, payment_method, reference_month, sequence, created_at, sealed",
          { count: "exact" },
        )
        .order("id")
        .range(from, to),
    );
    return Promise.all(
      rows.map(async ({ sealed, ...row }) => {
        if (sealed === null) return { ...row, content: null };
        const content = await vault.tryUnseal<PaymentContent>("payments", row.id, sealed);
        return content ? { ...row, content } : { ...row, content, unreadable: true };
      }),
    );
  }

  const readSlots = () =>
    fetchAll((from, to) =>
      client
        .from("weekly_slots")
        .select("id, customer_id, start_time, start_date, end_date, created_at", { count: "exact" })
        .order("id")
        .range(from, to),
    );

  const readAppointments = () =>
    fetchAll((from, to) =>
      client
        .from("appointments")
        .select(
          "id, customer_id, weekly_slot_id, slot_date, session_date, start_time, status, created_at",
          { count: "exact" },
        )
        .order("id")
        .range(from, to),
    );

  async function readProfile(): Promise<StoredProfile | null> {
    const { data, error } = await client.from("professional_profiles").select("sealed").maybeSingle();
    if (error) throw error;
    return (
      data && {
        content: await vault.tryUnseal<ProfessionalProfile>(
          "professional_profiles",
          vault.ownerId(),
          data.sealed,
        ),
      }
    );
  }

  /** As versões guardam o texto como estava: a cifra delas também é a da evolução. */
  const openNotes = <T extends { appointment_id: string; sealed: string }>(rows: T[]) =>
    Promise.all(
      rows.map(async ({ sealed, ...row }) => ({
        ...row,
        content: await vault.tryUnseal<NoteContent>("session_notes", row.appointment_id, sealed),
      })),
    );
  const sealNotes = <T extends { appointment_id: string; content: NoteContent | null }>(rows: T[]) =>
    Promise.all(
      rows.map(async ({ content, ...row }) => ({
        ...row,
        sealed: await vault.seal("session_notes", row.appointment_id, content ?? LOST_NOTE),
      })),
    );

  const readNotes = async (): Promise<BackupNote[]> =>
    openNotes(
      await fetchAll((from, to) =>
        client
          .from("session_notes")
          .select("appointment_id, version, finished_at, saved_at, created_at, sealed", { count: "exact" })
          .order("appointment_id")
          .range(from, to),
      ),
    );

  const readNoteVersions = async (): Promise<BackupNoteVersion[]> =>
    openNotes(
      await fetchAll((from, to) =>
        client
          .from("session_note_versions")
          .select("appointment_id, version, saved_at, sealed", { count: "exact" })
          .order("appointment_id")
          .order("version")
          .range(from, to),
      ),
    );

  const readAnamneses = async (): Promise<BackupAnamnesis[]> => {
    const rows = await fetchAll((from, to) =>
      client
        .from("customer_anamneses")
        .select("customer_id, version, finished_at, saved_at, created_at, sealed", { count: "exact" })
        .order("customer_id")
        .range(from, to),
    );
    return Promise.all(
      rows.map(async ({ sealed, ...row }) => ({
        ...row,
        content: await vault.tryUnseal<NoteContent>("customer_anamneses", row.customer_id, sealed),
      })),
    );
  };

  return {
    async readAll(): Promise<BackupContent> {
      const [
        customers,
        plans,
        payments,
        slots,
        appointments,
        profile,
        notes,
        noteVersions,
        anamneses,
      ] = await Promise.all([
        readCustomers(),
        readPlans(),
        readPayments(),
        readSlots(),
        readAppointments(),
        readProfile(),
        readNotes(),
        readNoteVersions(),
        readAnamneses(),
      ]);
      const content = {
        customers,
        plans,
        payments,
        slots,
        appointments,
        profile,
        notes,
        noteVersions,
        anamneses,
      };
      if (!isConsistent(content)) throw new BackupError("backup_changed_while_reading");
      return content;
    },

    /** Só funciona em conta sem pacientes. Devolve quantos pacientes voltaram. */
    async restore(content: BackupContent): Promise<number> {
      if (!isConsistent(content)) throw new BackupError("backup_damaged");
      const { customers, plans, payments, slots, appointments, profile, notes, noteVersions, anamneses } =
        withNewIds(content);

      const sealedCustomers = await Promise.all(
        customers.map(async ({ content: opened, ...row }) => ({
          ...row,
          sealed: await vault.seal("customers", row.id, opened ?? LOST_CUSTOMER),
        })),
      );
      const sealedPayments = await Promise.all(
        payments.map(async ({ content: opened, ...row }) => {
          delete row.unreadable;
          return { ...row, sealed: opened && (await vault.seal("payments", row.id, opened)) };
        }),
      );

      const sealedAnamneses = await Promise.all(
        anamneses.map(async ({ content: opened, ...row }) => ({
          ...row,
          sealed: await vault.seal("customer_anamneses", row.customer_id, opened ?? LOST_NOTE),
        })),
      );

      const { data, error } = await client.rpc("restore_backup", {
        p_customers: sealedCustomers satisfies Json,
        p_plans: plans satisfies Json,
        p_payments: sealedPayments satisfies Json,
        p_slots: slots satisfies Json,
        p_appointments: appointments satisfies Json,
        p_profile_sealed:
          profile?.content
          ? await vault.seal("professional_profiles", vault.ownerId(), profile.content)
          : null,
        p_notes: (await sealNotes(notes)) satisfies Json,
        p_note_versions: (await sealNotes(noteVersions)) satisfies Json,
        p_anamneses: sealedAnamneses satisfies Json,
      });
      if (error) throw error;
      return data;
    },

    /** Conta também os inativos: qualquer paciente impede a restauração. */
    async hasCustomers(): Promise<boolean> {
      const { count, error } = await client.from("customers").select("id", { count: "exact", head: true });
      if (error) throw error;
      return (count ?? 0) > 0;
    },

    async lastBackupAt(): Promise<string | null> {
      const { data, error } = await client.from("backup_status").select("last_backup_at").maybeSingle();
      if (error) throw error;
      return data?.last_backup_at ?? null;
    },

    async markDownloaded(at: string): Promise<void> {
      const { error } = await client
        .from("backup_status")
        .upsert({ owner_id: vault.ownerId(), last_backup_at: at });
      if (error) throw error;
    },
  };
}

export type BackupRepository = ReturnType<typeof createBackupRepository>;
