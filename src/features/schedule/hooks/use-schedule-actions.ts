import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { SESSION_STATUS_LABELS } from "../constants/session.labels";
import { scheduleRepository } from "../repository/schedule.repository";
import type { NewSessionDTO, Session, SessionChange, SlotChangeDTO } from "../types/schedule.types";
import { scheduleKeys } from "./schedule.keys";

function useInvalidateSchedule() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: scheduleKeys.all });
}

/** Cria a sessão avulsa ou, com `repeats`, o horário fixo que começa nela. */
export function useCreateSession() {
  const invalidate = useInvalidateSchedule();

  return useAppMutation({
    mutationFn: ({ repeats, ...session }: NewSessionDTO & { repeats: boolean }) =>
      repeats
        ? scheduleRepository.createSlot({ ...session, startDate: session.date })
        : scheduleRepository.createSession(session),
    onSuccess: (_, { repeats }) => {
      toast.success(repeats ? "Horário fixo criado." : "Sessão marcada.");
      return invalidate();
    },
  });
}

export function useSaveSession() {
  const invalidate = useInvalidateSchedule();

  return useAppMutation({
    mutationFn: ({ session, change }: { session: Session; change: SessionChange }) =>
      scheduleRepository.saveSession(session, change),
    onSuccess: (_, { change }) => {
      toast.success(
        change.date || !change.status
          ? "Horário da sessão mudado."
          : `Situação salva: ${SESSION_STATUS_LABELS[change.status].toLowerCase()}.`,
      );
      return invalidate();
    },
  });
}

export function useRemoveSession() {
  const invalidate = useInvalidateSchedule();

  return useAppMutation({
    mutationFn: (session: Session) => scheduleRepository.removeSession(session),
    onSuccess: () => {
      toast.success("Sessão excluída.");
      return invalidate();
    },
  });
}

export function useChangeSlot() {
  const invalidate = useInvalidateSchedule();

  return useAppMutation({
    mutationFn: ({ id, change }: { id: string; change: SlotChangeDTO }) =>
      scheduleRepository.changeSlot(id, change),
    onSuccess: () => {
      toast.success("Horário fixo mudado.");
      return invalidate();
    },
  });
}

export function useEndSlot() {
  const invalidate = useInvalidateSchedule();

  return useAppMutation({
    mutationFn: ({ id, lastDate }: { id: string; lastDate: string }) =>
      scheduleRepository.endSlot(id, lastDate),
    onSuccess: (hasChanged) => {
      if (hasChanged) toast.success("Horário fixo encerrado.");
      else toast.info("Este horário fixo já terminava antes desse dia.");
      return invalidate();
    },
  });
}
