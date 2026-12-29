import { getISODay, parseISO } from "date-fns";
import { moveDay } from "@/features/schedule/lib/week";
import type { Appointment, WeeklySlot } from "@/features/schedule/types/schedule.types";
import { SessionStatus } from "@/shared/types/domain.enums";

const WEEKS_BEFORE = 12;
const WEEKS_AFTER = 4;

type Weekly = {
  name: string;
  /** 1 é segunda. */
  weekday: number;
  time: string;
  /** Semanas atrás em que a pessoa faltou ou desmarcou. Nas outras, a sessão aconteceu. */
  missed?: number;
  canceled?: number;
  /** A próxima sessão foi movida para este horário. */
  movedTo?: string;
  /** Parou há tantas semanas. */
  endedWeeksAgo?: number;
};

// Horários que não se cruzam em nenhum dia, para a semana não nascer com dois na mesma hora.
const WEEKLY: Weekly[] = [
  { name: "Otto Lima", weekday: 1, time: "09:00" },
  { name: "Téo Almeida", weekday: 1, time: "16:00", missed: 2 },
  { name: "Marina Lopes", weekday: 2, time: "14:00" },
  { name: "Helena Cruz", weekday: 3, time: "10:00", canceled: 1 },
  { name: "Nina Sá", weekday: 3, time: "17:00", endedWeeksAgo: 5 },
  { name: "Lia Campos", weekday: 4, time: "15:30", missed: 3 },
  { name: "Davi Rocha", weekday: 5, time: "11:00", movedTo: "13:00" },
];

/** Dois por mês, em semanas alternadas: sessões avulsas. */
const EVERY_OTHER_WEEK = [
  { name: "João Prado", weekday: 4, time: "10:00", firstWeek: 0 },
  { name: "Caio Dias", weekday: 5, time: "09:00", firstWeek: 1 },
];

/** Os mesmos dias das cobranças avulsas em `demo.store.ts`. */
const SINGLES = [
  { name: "Rafael Nunes", time: "18:00", days: [-7, 0, 7] },
  { name: "Bruna Reis", time: "19:00", days: [-22, -8] },
  { name: "Alice Melo", time: "08:00", days: [-15, 2] },
];

export function createDemoSchedule(
  today: string,
  customerIds: Map<string, string>,
  createId: (group: number, index: number) => string,
): { slots: WeeklySlot[]; appointments: Appointment[] } {
  const slots: WeeklySlot[] = [];
  const appointments: Appointment[] = [];
  const oldest = moveDay(today, -WEEKS_BEFORE * 7);

  const firstOn = (weekday: number) => moveDay(oldest, (weekday - getISODay(parseISO(oldest)) + 7) % 7);
  const add = (row: Omit<Appointment, "id">) =>
    appointments.push({ id: createId(5, appointments.length + 1), ...row });
  const addSingle = (name: string, date: string, time: string) =>
    add({
      customer_id: customerIds.get(name)!,
      weekly_slot_id: null,
      slot_date: null,
      session_date: date,
      start_time: time,
      status: date < today ? SessionStatus.DONE : SessionStatus.SCHEDULED,
    });

  for (const { name, weekday, time, missed, canceled, movedTo, endedWeeksAgo } of WEEKLY) {
    const slot: WeeklySlot = {
      id: createId(4, slots.length + 1),
      customer_id: customerIds.get(name)!,
      start_time: time,
      start_date: firstOn(weekday),
      end_date: endedWeeksAgo === undefined ? null : moveDay(today, -endedWeeksAgo * 7),
    };
    slots.push(slot);

    const past: string[] = [];
    let day = slot.start_date;
    for (; day < today; day = moveDay(day, 7)) past.unshift(day);
    const save = (date: string, status: Appointment["status"], startTime = time) =>
      add({
        customer_id: slot.customer_id,
        weekly_slot_id: slot.id,
        slot_date: date,
        session_date: date,
        start_time: startTime,
        status,
      });

    past.forEach((date, index) => {
      if (slot.end_date && date > slot.end_date) return;
      const weeksAgo = index + 1;
      if (weeksAgo === missed) save(date, SessionStatus.MISSED);
      else if (weeksAgo === canceled) save(date, SessionStatus.CANCELED);
      else save(date, SessionStatus.DONE);
    });
    if (movedTo) save(day, SessionStatus.SCHEDULED, movedTo);
  }

  for (const { name, weekday, time, firstWeek } of EVERY_OTHER_WEEK) {
    for (let week = firstWeek; week <= WEEKS_BEFORE + WEEKS_AFTER; week += 2) {
      addSingle(name, moveDay(firstOn(weekday), week * 7), time);
    }
  }
  for (const { name, time, days } of SINGLES) {
    for (const distance of days) addSingle(name, moveDay(today, distance), time);
  }

  return { slots, appointments };
}
