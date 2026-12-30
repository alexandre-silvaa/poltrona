import { useAppQuery } from "@/shared/hooks/use-app-query";
import { scheduleRepository } from "../repository/schedule.repository";
import { scheduleKeys } from "./schedule.keys";

interface UseSessionsOptions {
  customerId?: string;
  enabled?: boolean;
}

export function useSessions(from: string, to: string, { customerId, enabled }: UseSessionsOptions = {}) {
  return useAppQuery({
    queryKey: scheduleKeys.sessions(from, to, customerId),
    queryFn: () => scheduleRepository.listBetween(from, to, customerId),
    enabled,
  });
}

/** Horários fixos do paciente que ainda valem. */
export function useCustomerSlots(customerId: string) {
  return useAppQuery({
    queryKey: scheduleKeys.slots(customerId),
    queryFn: () => scheduleRepository.listSlots(customerId),
  });
}
