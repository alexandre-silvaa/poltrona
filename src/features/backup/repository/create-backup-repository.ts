import type { SupabaseClient } from "@supabase/supabase-js";
import type { CustomerContent } from "@/features/customers/types/customer.types";
import type { PaymentContent } from "@/features/payments/types/payment.types";
import type { Database, Json } from "@/shared/@types/database.types";
import { fetchAll } from "@/shared/infrastructure/supabase/fetch-all";
import type { VaultSession } from "@/shared/vault/vault-session";
import {
  isConsistent,
  withNewIds,
  type BackupContent,
  type BackupCustomer,
  type BackupPayment,
} from "../lib/backup-content";
import { BackupError } from "../lib/backup-error";

const LOST_CUSTOMER: CustomerContent = {
  name: "Registro que não abriu",
  email: null,
  phone: null,
  notes: null,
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
        content: await vault.tryUnseal<CustomerContent>("customers", row.id, sealed),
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

  return {
    async readAll(): Promise<BackupContent> {
      const [customers, plans, payments] = await Promise.all([readCustomers(), readPlans(), readPayments()]);
      const content = { customers, plans, payments };
      if (!isConsistent(content)) throw new BackupError("backup_changed_while_reading");
      return content;
    },

    /** Só funciona em conta sem pacientes. Devolve quantos pacientes voltaram. */
    async restore(content: BackupContent): Promise<number> {
      if (!isConsistent(content)) throw new BackupError("backup_damaged");
      const { customers, plans, payments } = withNewIds(content);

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

      const { data, error } = await client.rpc("restore_backup", {
        p_customers: sealedCustomers satisfies Json,
        p_plans: plans satisfies Json,
        p_payments: sealedPayments satisfies Json,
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
