import { format, isSameMonth, isSameYear, isWeekend, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatShortDay } from "@/shared/utils/date";
import type { WeeklySlot } from "../types/schedule.types";
import { moveDay } from "./week";

const toLabel = (hours: number, minutes: string) => `${hours}h${minutes === "00" ? "" : minutes}`;

/** "14:30" vira "14h30" */
export function formatTime(time: string): string {
  const [hours, minutes] = time.split(":");
  return toLabel(Number(hours), minutes!);
}

/** "14h às 15h" */
export function formatTimeRange(time: string): string {
  const [hours, minutes] = time.split(":");
  return `${formatTime(time)} às ${toLabel(Number(hours) + 1, minutes!)}`;
}

/** "terça" */
export const toWeekday = (day: string) =>
  format(parseISO(day), "EEEE", { locale: ptBR }).replace("-feira", "");

export const formatSessionCount = (count: number) =>
  count === 0 ? "nenhuma sessão" : count === 1 ? "1 sessão" : `${count} sessões`;

/** "14 a 20 de dezembro", com o ano só quando não é o atual ou quando a semana tem dois. */
export function formatWeek(monday: string, today = new Date()): string {
  const [first, last] = [parseISO(monday), parseISO(moveDay(monday, 6))];
  const write = (date: Date, pattern: string) => format(date, pattern, { locale: ptBR });
  const hasTwoYears = !isSameYear(first, last);
  const full = hasTwoYears || !isSameYear(last, today) ? "d 'de' MMMM 'de' yyyy" : "d 'de' MMMM";
  const start = isSameMonth(first, last) ? "d" : hasTwoYears ? full : "d 'de' MMMM";
  return `${write(first, start)} a ${write(last, full)}`;
}

/** "Toda terça, das 14h às 15h", com o começo ou o fim quando ainda vão acontecer. */
export function formatSlot({ start_date, start_time, end_date }: WeeklySlot, today: string): string {
  const shortDay = (day: string) => formatShortDay(parseISO(day), parseISO(today));
  return [
    `${isWeekend(parseISO(start_date)) ? "Todo" : "Toda"} ${toWeekday(start_date)}`,
    `das ${formatTimeRange(start_time)}`,
    start_date > today && `a partir de ${shortDay(start_date)}`,
    end_date && `até ${shortDay(end_date)}`,
  ]
    .filter(Boolean)
    .join(", ");
}
