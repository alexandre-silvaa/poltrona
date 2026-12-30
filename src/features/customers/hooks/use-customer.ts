import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { todayISODate } from "@/features/payments/constants/payment.labels";
import { scheduleKeys } from "@/features/schedule/hooks/schedule.keys";
import { scheduleRepository } from "@/features/schedule/repository/schedule.repository";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { useAppQuery } from "@/shared/hooks/use-app-query";
import { customerRepository } from "../repository/customer.repository";
import { customerKeys } from "./customer.keys";

export function useCustomer(id: string | undefined) {
  return useAppQuery({
    queryKey: customerKeys.detail(id ?? ""),
    queryFn: () => customerRepository.getById(id as string),
    enabled: !!id,
  });
}

export function useSetCustomerActive(id: string) {
  const queryClient = useQueryClient();

  return useAppMutation({
    mutationFn: async (isActive: boolean) => {
      // Sem uma data de fim, o tempo parado apareceria na agenda como sessões marcadas.
      const endedSlots = isActive ? 0 : await scheduleRepository.endCustomerSlots(id, todayISODate());
      return { customer: await customerRepository.setActive(id, isActive), endedSlots };
    },
    onSuccess: ({ customer, endedSlots }) => {
      // Lista, detalhe e opções de seletor (inativos saem do seletor).
      queryClient.invalidateQueries({ queryKey: customerKeys.all });
      queryClient.invalidateQueries({ queryKey: scheduleKeys.all });
      toast.success(
        customer.is_active ? "Paciente reativado." : "Paciente inativado.",
        { description: endedSlots > 0 ? "O horário fixo na agenda termina hoje." : undefined },
      );
    },
  });
}
