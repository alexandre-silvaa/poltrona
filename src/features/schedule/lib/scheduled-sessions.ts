import { SessionStatus } from "@/shared/types/domain.enums";
import type { ScheduledSession, SessionCustomer, WeeklySlot } from "../types/schedule.types";
import { sessionsBetween, type SessionsBetweenInput } from "./week";

interface ScheduledSessionsInput extends SessionsBetweenInput {
  customers: Map<string, SessionCustomer>;
  today: string;
}

/** Sessões com o nome do paciente. O que ainda estava marcado para um inativo some. */
export function scheduledSessions({ customers, today, ...input }: ScheduledSessionsInput): ScheduledSession[] {
  return sessionsBetween(input).flatMap((session) => {
    const customer = customers.get(session.customerId);
    if (!customer) return [];
    const isWaiting = session.status === SessionStatus.SCHEDULED && session.date > today;
    if (!customer.isActive && isWaiting) return [];
    return [{ ...session, customerName: customer.name }];
  });
}

/** Ainda vai acontecer alguma vez, a partir de `today`. */
export const isSlotOpen = ({ start_date, end_date }: WeeklySlot, today: string) =>
  end_date === null || (end_date >= today && end_date >= start_date);
