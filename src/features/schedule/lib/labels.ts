import { format, isSameMonth, isSameYear, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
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

/** "14 a 20 de dezembro", com o ano só quando não é o atual ou quando a semana tem dois. */
export function formatWeek(monday: string, today = new Date()): string {
  const [first, last] = [parseISO(monday), parseISO(moveDay(monday, 6))];
  const write = (date: Date, pattern: string) => format(date, pattern, { locale: ptBR });
  const hasTwoYears = !isSameYear(first, last);
  const full = hasTwoYears || !isSameYear(last, today) ? "d 'de' MMMM 'de' yyyy" : "d 'de' MMMM";
  const start = isSameMonth(first, last) ? "d" : hasTwoYears ? full : "d 'de' MMMM";
  return `${write(first, start)} a ${write(last, full)}`;
}
