import { workLeftBehind } from "@/features/session-notes/hooks/use-opened-note";
import { useAppQuery } from "@/shared/hooks/use-app-query";
import { anamnesisRepository } from "../repository/anamnesis.repository";
import { localAnamnesisCopies } from "../repository/local-anamnesis-copies";
import { anamnesisKeys } from "./anamnesis.keys";

export function useAnamnesis(customerId: string) {
  return useAppQuery({
    queryKey: anamnesisKeys.saved(customerId),
    queryFn: async () => ({
      saved: await anamnesisRepository.get(customerId),
      hasLocalCopy: localAnamnesisCopies.ids().includes(customerId),
    }),
  });
}

/** O ponto de partida do editor. Lido a cada abertura, e nunca trocado no meio da escrita. */
export function useOpenedAnamnesis(customerId: string) {
  return useAppQuery({
    queryKey: anamnesisKeys.opened(customerId),
    queryFn: async () => {
      await workLeftBehind(customerId);
      const [saved, copy] = await Promise.all([
        anamnesisRepository.get(customerId),
        localAnamnesisCopies.read(customerId),
      ]);
      return { saved, copy };
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
  });
}
