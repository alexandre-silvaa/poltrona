import { format, isSameYear } from "date-fns";
import { ptBR } from "date-fns/locale";

/** "Segunda, 28 de dezembro" */
export function formatLongDay(date: Date) {
  const text = format(date, "EEEE, d 'de' MMMM", { locale: ptBR }).replace("-feira", "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "29 de dezembro de 2026" */
export function formatFullDay(date: Date) {
  return format(date, "d 'de' MMMM 'de' yyyy", { locale: ptBR });
}

/** "dezembro", ou "janeiro de 2027" quando o ano não é o atual. */
export function formatMonth(date: Date, today = new Date()) {
  return format(date, isSameYear(date, today) ? "MMMM" : "MMMM 'de' yyyy", { locale: ptBR });
}

/** "20/12", ou "04/01/2027" quando o ano não é o atual. */
export function formatShortDay(date: Date, today = new Date()) {
  return format(date, isSameYear(date, today) ? "dd/MM" : "dd/MM/yyyy");
}
