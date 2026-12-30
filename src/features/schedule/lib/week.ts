import { addDays, differenceInCalendarDays, format, isValid, parseISO, startOfWeek } from "date-fns";
import { SessionStatus } from "@/shared/types/domain.enums";
import type { Appointment, Session, WeeklySlot } from "../types/schedule.types";

const DAYS = 7;

/** Datas da agenda são texto local (AAAA-MM-DD): "terça às 14h" não muda com o fuso. */
export const moveDay = (day: string, amount: number) =>
  format(addDays(parseISO(day), amount), "yyyy-MM-dd");

/** Véspera do primeiro dos dias. */
export const dayBefore = (...days: string[]) => moveDay([...days].sort()[0]!, -1);

/** Enquanto a pessoa digita o ano, o campo de data passa por valores como 0002-01-05. */
export const isDay = (value: string) =>
  /^20\d{2}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value));

/** As sete datas da semana de `day`, de segunda a domingo. */
export function weekOf(day: string): string[] {
  const monday = format(startOfWeek(parseISO(day), { weekStartsOn: 1 }), "yyyy-MM-dd");
  return Array.from({ length: DAYS }, (_, index) => moveDay(monday, index));
}

/**
 * Último dia do horário antigo quando o novo começa em `startDate`. A semana da troca não
 * fica com as duas sessões, mas o que já passou, ou é de hoje, continua na agenda.
 */
export function lastDateBefore(startDate: string, today: string): string {
  const sunday = moveDay(weekOf(startDate)[0]!, -1);
  const kept = sunday > today ? sunday : today;
  return kept < startDate ? kept : dayBefore(startDate);
}

/** Primeira vez que o horário fixo cai em `from` ou depois. */
function slotDateFrom(startDate: string, from: string): string {
  const behind = Math.max(0, differenceInCalendarDays(parseISO(from), parseISO(startDate)));
  return moveDay(startDate, Math.ceil(behind / DAYS) * DAYS);
}

/** Próxima vez do horário fixo, sem contar hoje. */
export const nextSlotDate = ({ start_date }: Pick<WeeklySlot, "start_date">, today: string) =>
  slotDateFrom(start_date, moveDay(today, 1));

/** Dias em que o horário fixo cai no período. */
function slotDates({ start_date, end_date }: WeeklySlot, from: string, to: string): string[] {
  const last = end_date !== null && end_date < to ? end_date : to;
  const dates: string[] = [];
  for (let day = slotDateFrom(start_date, from); day <= last; day = moveDay(day, DAYS)) {
    dates.push(day);
  }
  return dates;
}

const slotKey = (slotId: string, slotDate: string) => `${slotId}:${slotDate}`;

const byDateAndTime = (a: Session, b: Session) =>
  a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.key.localeCompare(b.key);

export interface SessionsBetweenInput {
  slots: WeeklySlot[];
  /** Precisa trazer também as que saíram do período: `slot_date` ou `session_date` dentro dele. */
  appointments: Appointment[];
  from: string;
  to: string;
}

/**
 * Sessões do período. O horário fixo é só uma regra, calculada aqui; o banco guarda
 * apenas as sessões que fogem dela.
 */
export function sessionsBetween({ slots, appointments, from, to }: SessionsBetweenInput): Session[] {
  const lastDates = new Map(slots.map(({ id, end_date }) => [id, end_date]));
  const replaced = new Set<string>();
  const sessions: Session[] = [];

  for (const row of appointments) {
    const { weekly_slot_id: slotId, slot_date: slotDate } = row;
    const status = row.status as SessionStatus;
    const key = slotId && slotDate ? slotKey(slotId, slotDate) : row.id;
    replaced.add(key);

    if (status === SessionStatus.DELETED) continue;
    if (row.session_date < from || row.session_date > to) continue;
    // O horário fixo terminou antes deste dia: só fica o que chegou a acontecer.
    const lastDate = slotId && lastDates.get(slotId);
    const isAfterEnd = !!lastDate && !!slotDate && slotDate > lastDate;
    if (isAfterEnd && status !== SessionStatus.DONE && status !== SessionStatus.MISSED) continue;

    sessions.push({
      key,
      customerId: row.customer_id,
      date: row.session_date,
      startTime: row.start_time,
      status,
      slotId,
      slotDate,
      appointmentId: row.id,
    });
  }

  for (const slot of slots) {
    for (const date of slotDates(slot, from, to)) {
      const key = slotKey(slot.id, date);
      if (replaced.has(key)) continue;
      sessions.push({
        key,
        customerId: slot.customer_id,
        date,
        startTime: slot.start_time,
        status: SessionStatus.SCHEDULED,
        slotId: slot.id,
        slotDate: date,
        appointmentId: null,
      });
    }
  }

  return sessions.sort(byDateAndTime);
}
