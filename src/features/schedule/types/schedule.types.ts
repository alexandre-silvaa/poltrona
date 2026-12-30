import type { SessionStatus } from "@/shared/types/domain.enums";

/** Regra: repete toda semana, no dia da semana de `start_date`. */
export type WeeklySlot = {
  id: string;
  customer_id: string;
  /** "14:30" */
  start_time: string;
  /** Primeira sessão. */
  start_date: string;
  /** Último dia em que a regra vale. Antes de `start_date`, ela nunca acontece. */
  end_date: string | null;
};

/** Sessão que foge da regra: avulsa, movida ou com a situação marcada. */
export type Appointment = {
  id: string;
  customer_id: string;
  weekly_slot_id: string | null;
  /** Dia em que a sessão cairia pelo horário fixo. */
  slot_date: string | null;
  session_date: string;
  start_time: string;
  status: string;
};

export type Session = {
  /** A mesma antes e depois de a sessão virar linha no banco. */
  key: string;
  customerId: string;
  date: string;
  startTime: string;
  status: SessionStatus;
  slotId: string | null;
  slotDate: string | null;
  appointmentId: string | null;
};

export type ScheduledSession = Session & { customerName: string };

export type SessionCustomer = { name: string; isActive: boolean };

export type SessionChange = {
  status?: SessionStatus;
  date?: string;
  startTime?: string;
};

export type NewSessionDTO = { customerId: string; date: string; startTime: string };

export type NewSlotDTO = {
  customerId: string;
  /** Primeira sessão. O dia da semana é o dela. */
  startDate: string;
  startTime: string;
};

export type SlotChangeDTO = {
  /** Último dia em que o horário antigo vale. */
  lastDate: string;
  startDate: string;
  startTime: string;
};
