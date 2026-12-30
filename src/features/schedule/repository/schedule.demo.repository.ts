import type { DemoStore } from "@/features/demo/demo.store";
import { todayISODate } from "@/features/payments/constants/payment.labels";
import { SessionStatus } from "@/shared/types/domain.enums";
import { isSlotOpen, scheduledSessions } from "../lib/scheduled-sessions";
import type { WeeklySlot } from "../types/schedule.types";
import type { ScheduleRepository } from "./schedule.repository";

/** Repete as regras do banco: uma linha por sessão e horário fixo que nunca é esticado. */
export function createDemoScheduleRepository(
  store: DemoStore,
  today: () => string = todayISODate,
): ScheduleRepository {
  const endAfter = (slots: WeeklySlot[], lastDate: string) => {
    const open = slots.filter(({ end_date }) => end_date === null || end_date > lastDate);
    for (const slot of open) slot.end_date = lastDate;
    return open.length;
  };
  const addSlot = (slot: Omit<WeeklySlot, "id">) => {
    store.slots.push({ id: crypto.randomUUID(), ...slot });
  };

  const saveSession: ScheduleRepository["saveSession"] = async (
    { slotId, slotDate, appointmentId, ...session },
    change,
  ) => {
    const saved = store.appointments.find((row) =>
      slotId ? row.weekly_slot_id === slotId && row.slot_date === slotDate : row.id === appointmentId,
    );
    const row = saved ?? {
      id: crypto.randomUUID(),
      customer_id: session.customerId,
      weekly_slot_id: slotId,
      slot_date: slotDate,
      session_date: session.date,
      start_time: session.startTime,
      status: session.status,
    };
    row.session_date = change.date ?? row.session_date;
    row.start_time = change.startTime ?? row.start_time;
    row.status = change.status ?? row.status;
    if (!saved) store.appointments.push(row);
    return row.id;
  };

  return {
    saveSession,

    async removeSession(session) {
      if (store.notes.some((note) => note.appointmentId === session.appointmentId)) {
        throw Object.assign(new Error("Esta sessão tem evolução."), { code: "PL004" });
      }
      if (session.slotId) await saveSession(session, { status: SessionStatus.DELETED });
      else store.appointments = store.appointments.filter(({ id }) => id !== session.appointmentId);
    },

    async listBetween(from, to, customerId) {
      const ofCustomer = (row: { customer_id: string }) => !customerId || row.customer_id === customerId;
      return scheduledSessions({
        slots: store.slots.filter(ofCustomer),
        appointments: store.appointments.filter(ofCustomer),
        customers: new Map(store.customers.map((row) => [row.id, { name: row.name, isActive: row.is_active }])),
        from,
        to,
        today: today(),
      });
    },

    listSlots: async (customerId) =>
      store.slots
        .filter((slot) => slot.customer_id === customerId && isSlotOpen(slot, today()))
        .map((slot) => ({ ...slot }))
        .sort((a, b) => a.start_date.localeCompare(b.start_date)),

    async createSession({ customerId, date, startTime }) {
      store.appointments.push({
        id: crypto.randomUUID(),
        customer_id: customerId,
        weekly_slot_id: null,
        slot_date: null,
        session_date: date,
        start_time: startTime,
        status: SessionStatus.SCHEDULED,
      });
    },

    async createSlot({ customerId, startDate, startTime }) {
      addSlot({ customer_id: customerId, start_time: startTime, start_date: startDate, end_date: null });
    },

    async changeSlot(id, { lastDate, startDate, startTime }) {
      const slot = store.slots.find((current) => current.id === id);
      const end = slot?.end_date ?? null;
      if (!slot || endAfter([slot], lastDate) === 0) {
        throw Object.assign(new Error("Este horário já mudou."), { code: "PL001" });
      }
      addSlot({ customer_id: slot.customer_id, start_time: startTime, start_date: startDate, end_date: end });
    },

    endSlot: async (id, lastDate) =>
      endAfter(store.slots.filter((slot) => slot.id === id), lastDate) > 0,

    endCustomerSlots: async (customerId, lastDate) =>
      endAfter(store.slots.filter((slot) => slot.customer_id === customerId), lastDate),
  };
}
