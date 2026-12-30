import { scheduleKeys } from "@/features/schedule/hooks/schedule.keys";

export const noteKeys = {
  /** Dentro da agenda: marcar que uma sessão aconteceu muda o que falta escrever. */
  lists: [...scheduleKeys.all, "notes"] as const,
  byCustomer: (customerId: string) => [...noteKeys.lists, "customer", customerId] as const,
  toWrite: (from: string, to: string) => [...noteKeys.lists, "to-write", { from, to }] as const,
  versions: (appointmentId: string, version: number) =>
    [...noteKeys.lists, "versions", appointmentId, version] as const,
  exists: (appointmentId: string | null) => [...noteKeys.lists, "exists", appointmentId] as const,
  opened: (appointmentId: string) => ["session-note", appointmentId] as const,
};
