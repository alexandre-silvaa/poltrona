import type { SupabaseClient } from "@supabase/supabase-js";
import { openCustomerContent } from "@/features/customers/repository/customer.content";
import { todayISODate } from "@/features/payments/constants/payment.labels";
import type { Database } from "@/shared/@types/database.types";
import { fetchAll } from "@/shared/infrastructure/supabase/fetch-all";
import type { VaultSession } from "@/shared/vault/vault-session";
import { SessionStatus } from "@/shared/types/domain.enums";
import { isSlotOpen, scheduledSessions } from "../lib/scheduled-sessions";
import type {
  NewSessionDTO,
  NewSlotDTO,
  ScheduledSession,
  Session,
  SessionChange,
  SessionCustomer,
  SlotChangeDTO,
  WeeklySlot,
} from "../types/schedule.types";

type SealedCustomer = { id: string; is_active: boolean; sealed: string };

const CUSTOMER = "customer:customers(id, is_active, sealed)";
const SLOT_SELECT = "id, customer_id, start_time, start_date, end_date";
const SLOT_WITH_CUSTOMER = `${SLOT_SELECT}, ${CUSTOMER}` as const;
const APPOINTMENT_WITH_CUSTOMER =
  `id, customer_id, weekly_slot_id, slot_date, session_date, start_time, status, ${CUSTOMER}` as const;

/** O banco devolve "14:00:00". */
const withShortTime = <T extends { start_time: string }>(row: T): T => ({
  ...row,
  start_time: row.start_time.slice(0, 5),
});

/** Só alcança o horário que passaria de `lastDate`: encerrar nunca estica um que já tinha fim. */
const endsAfter = (lastDate: string) => `end_date.is.null,end_date.gt.${lastDate}`;

/** Agenda no Supabase. Dia, hora e situação vão legíveis; o nome só é aberto aqui. */
export function createSupabaseScheduleRepository(
  client: SupabaseClient<Database>,
  vault: VaultSession,
  today: () => string = todayISODate,
) {
  async function openCustomers(rows: { customer: SealedCustomer | null }[]) {
    const sealed = new Map(rows.flatMap(({ customer }) => (customer ? [[customer.id, customer] as const] : [])));
    return new Map<string, SessionCustomer>(
      await Promise.all(
        [...sealed.values()].map(
          async (row) =>
            [row.id, { name: (await openCustomerContent(vault, row)).name, isActive: row.is_active }] as const,
        ),
      ),
    );
  }

  /** Devolve o id da linha, que pode ter nascido agora. */
  async function saveSession(session: Session, change: SessionChange): Promise<string> {
    const { slotId, slotDate, appointmentId } = session;

    if (slotId && slotDate && !appointmentId) {
      // Outro aparelho pode ter criado a linha: a chave única faz os dois mexerem na mesma.
      const { data, error } = await client
        .from("appointments")
        .upsert(
          {
            owner_id: vault.ownerId(),
            customer_id: session.customerId,
            weekly_slot_id: slotId,
            slot_date: slotDate,
            session_date: change.date ?? session.date,
            start_time: change.startTime ?? session.startTime,
            status: change.status ?? session.status,
          },
          { onConflict: "weekly_slot_id,slot_date" },
        )
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    }

    // `single` acusa se a sessão não existe mais, em vez de fingir que gravou.
    const { data, error } = await client
      .from("appointments")
      .update({
        session_date: change.date,
        start_time: change.startTime,
        status: change.status,
      })
      .eq("id", appointmentId!)
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  }

  return {
    saveSession,

    /** O banco recusa (PL004) se houver evolução. */
    async removeSession(session: Session): Promise<void> {
      if (session.slotId) {
        // Sem a linha, o horário fixo faria a sessão aparecer de novo.
        await saveSession(session, { status: SessionStatus.DELETED });
        return;
      }
      const { error } = await client.from("appointments").delete().eq("id", session.appointmentId!);
      if (error) throw error.code === "23503" ? { ...error, code: "PL004" } : error;
    },

    async listBetween(from: string, to: string, customerId?: string): Promise<ScheduledSession[]> {
      const [slots, appointments] = await Promise.all([
        fetchAll((first, last) => {
          const query = client.from("weekly_slots").select(SLOT_WITH_CUSTOMER, { count: "exact" });
          return (customerId ? query.eq("customer_id", customerId) : query).order("id").range(first, last);
        }),
        fetchAll((first, last) => {
          const query = client
            .from("appointments")
            .select(APPOINTMENT_WITH_CUSTOMER, { count: "exact" })
            .or(
              `and(session_date.gte.${from},session_date.lte.${to}),and(slot_date.gte.${from},slot_date.lte.${to})`,
            );
          return (customerId ? query.eq("customer_id", customerId) : query).order("id").range(first, last);
        }),
      ]);

      return scheduledSessions({
        slots: slots.map(withShortTime),
        appointments: appointments.map(withShortTime),
        customers: await openCustomers([...slots, ...appointments]),
        from,
        to,
        today: today(),
      });
    },

    /** Horários fixos de um paciente que ainda valem. */
    async listSlots(customerId: string): Promise<WeeklySlot[]> {
      const { data, error } = await client
        .from("weekly_slots")
        .select(SLOT_SELECT)
        .eq("customer_id", customerId)
        .order("start_date");
      if (error) throw error;
      return data.map(withShortTime).filter((slot) => isSlotOpen(slot, today()));
    },

    async createSession({ customerId, date, startTime }: NewSessionDTO): Promise<void> {
      const { error } = await client.from("appointments").insert({
        owner_id: vault.ownerId(),
        customer_id: customerId,
        session_date: date,
        start_time: startTime,
      });
      if (error) throw error;
    },

    async createSlot({ customerId, startDate, startTime }: NewSlotDTO): Promise<void> {
      const { error } = await client.from("weekly_slots").insert({
        owner_id: vault.ownerId(),
        customer_id: customerId,
        start_date: startDate,
        start_time: startTime,
      });
      if (error) throw error;
    },

    /** Encerra o horário atual e cria o novo, tudo ou nada. */
    async changeSlot(id: string, { lastDate, startDate, startTime }: SlotChangeDTO): Promise<void> {
      const { error } = await client.rpc("change_weekly_slot", {
        p_slot_id: id,
        p_last_date: lastDate,
        p_start_date: startDate,
        p_start_time: startTime,
      });
      if (error) throw error;
    },

    /** Falso quando o horário já terminava até `lastDate`: nada muda. */
    async endSlot(id: string, lastDate: string): Promise<boolean> {
      const { data, error } = await client
        .from("weekly_slots")
        .update({ end_date: lastDate })
        .eq("id", id)
        .or(endsAfter(lastDate))
        .select("id");
      if (error) throw error;
      return data.length > 0;
    },

    /** Encerra todos os horários de um paciente. Devolve quantos valiam. */
    async endCustomerSlots(customerId: string, lastDate: string): Promise<number> {
      const { data, error } = await client
        .from("weekly_slots")
        .update({ end_date: lastDate })
        .eq("customer_id", customerId)
        .or(endsAfter(lastDate))
        .select("id");
      if (error) throw error;
      return data.length;
    },
  };
}
