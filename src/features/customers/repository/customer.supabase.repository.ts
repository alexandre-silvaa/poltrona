import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Tables } from "@/shared/@types/database.types";
import type { PaginatedResponse, PaginationParams } from "@/shared/@types/pagination.types";
import { fetchAll } from "@/shared/infrastructure/supabase/fetch-all";
import type { VaultSession } from "@/shared/vault/vault-session";
import type {
  Customer,
  CustomerBillingPlan,
  CustomerContent,
  CustomerFilters,
  CustomerOption,
  CustomerWithBillingPlan,
  SaveCustomerDTO,
  StoredCustomerContent,
} from "../types/customer.types";
import { openCustomerContent } from "./customer.content";
import { byName, findCustomers } from "./customer.query";

type PlanRow = CustomerBillingPlan & { created_at: string };

const PLAN_COLUMNS =
  "id, type, amount, amount_mode, occurrences_per_month, start_date, is_active, created_at";
const CUSTOMER_WITH_PLAN = `*, billing_plans(${PLAN_COLUMNS})` as const;

/** Plano ativo mais recente (o embed já vem filtrado por is_active). */
function latestPlan(plans: PlanRow[] | null): CustomerBillingPlan | null {
  const [latest] = [...(plans ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (!latest) return null;

  const { id, type, amount, amount_mode, occurrences_per_month, start_date, is_active } = latest;
  return { id, type, amount, amount_mode, occurrences_per_month, start_date, is_active };
}

/** Pacientes no Supabase: o conteúdo é cifrado aqui antes de sair e aberto aqui ao voltar. */
export function createSupabaseCustomerRepository(client: SupabaseClient<Database>, vault: VaultSession) {
  async function toCustomer({ sealed, ...row }: Tables<"customers">): Promise<Customer> {
    return { ...row, ...(await openCustomerContent(vault, { id: row.id, sealed })) };
  }

  async function toCustomerWithBillingPlan({
    billing_plans,
    ...row
  }: Tables<"customers"> & { billing_plans: PlanRow[] | null }): Promise<CustomerWithBillingPlan> {
    return { ...(await toCustomer(row)), billingPlan: latestPlan(billing_plans) };
  }

  /** O que já está guardado. Falha se não abrir: gravar por cima apagaria o original. */
  async function readContent(id: string): Promise<StoredCustomerContent> {
    const { data, error } = await client.from("customers").select("sealed").eq("id", id).single();
    if (error) throw error;
    return vault.unseal<StoredCustomerContent>("customers", id, data.sealed);
  }

  async function loadAll({ onlyActive = false } = {}): Promise<CustomerWithBillingPlan[]> {
    const rows = await fetchAll((from, to) => {
      const query = client
        .from("customers")
        .select(CUSTOMER_WITH_PLAN, { count: "exact" })
        .eq("billing_plans.is_active", true);
      return (onlyActive ? query.eq("is_active", true) : query).order("id").range(from, to);
    });
    return Promise.all(rows.map(toCustomerWithBillingPlan));
  }

  return {
    async list(
      params: PaginationParams<CustomerFilters>,
    ): Promise<PaginatedResponse<CustomerWithBillingPlan>> {
      return findCustomers(await loadAll(), params);
    },

    async getById(id: string): Promise<CustomerWithBillingPlan> {
      const { data, error } = await client
        .from("customers")
        .select(CUSTOMER_WITH_PLAN)
        .eq("id", id)
        .eq("billing_plans.is_active", true)
        .single();

      if (error) {
        throw error;
      }

      return toCustomerWithBillingPlan(data);
    },

    async countActive(): Promise<number> {
      const { count, error } = await client
        .from("customers")
        .select("id", { count: "exact", head: true })
        .eq("is_active", true);

      if (error) {
        throw error;
      }

      return count ?? 0;
    },

    /** Opções para seletores (ex.: formulário de cobrança): pacientes ativos, por nome. */
    async listOptions(): Promise<CustomerOption[]> {
      return (await loadAll({ onlyActive: true }))
        .map(({ id, name, billingPlan }) => ({ id, name, billingPlan }))
        .sort(byName);
    },

    /** Cria (sem `id`) ou atualiza paciente + plano ativo numa única transação. */
    async save(data: SaveCustomerDTO, id?: string): Promise<Customer> {
      // A cifra é amarrada ao id, então ele nasce aqui, e não no banco.
      const customerId = id ?? crypto.randomUUID();
      const content: CustomerContent = {
        // Uma aba aberta na versão anterior não pode apagar campos que ela não conhece.
        ...(id ? await readContent(id) : null),
        name: data.name,
        birthDate: data.birthDate || null,
        cpf: data.cpf || null,
        guardian: data.guardian ?? null,
        email: data.email || null,
        phone: data.phone || null,
        notes: data.notes || null,
      };

      const { data: saved, error } = await client.rpc("save_customer_with_billing_plan", {
        p_customer_id: customerId,
        p_is_new: !id,
        p_sealed: await vault.seal("customers", customerId, content),
        p_plan_type: data.billingType,
        p_amount: data.amount,
        p_amount_mode: data.amountMode,
        p_occurrences_per_month: data.occurrencesPerMonth,
        p_start_date: data.startDate,
      });

      if (error) {
        throw error;
      }

      return toCustomer(saved);
    },

    /** Inativação lógica: clientes não são excluídos fisicamente. */
    async setActive(id: string, isActive: boolean): Promise<Customer> {
      const { data, error } = await client
        .from("customers")
        .update({ is_active: isActive })
        .eq("id", id)
        .select()
        .single();

      if (error) {
        throw error;
      }

      return toCustomer(data);
    },
  };
}
