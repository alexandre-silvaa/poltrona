import type { QueryClient } from "@tanstack/react-query";

export const vaultKeys = {
  exists: ["vault", "exists"] as const,
  /** Gravação de frase ou código novo. */
  change: ["vault", "change"] as const,
};

/**
 * Apaga da memória o que foi aberto. Fica só a resposta de que o cofre existe
 * (estava aberto, então existe), que não é segredo: sem ela, a tela da frase
 * recarregaria enquanto a pessoa digita.
 */
export function forgetOpenedData(client: QueryClient) {
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== vaultKeys.exists[0] });
  client.setQueryData(vaultKeys.exists, true);
  client.getMutationCache().clear();
}
