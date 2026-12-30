import type { QueryClient } from "@tanstack/react-query";

export const vaultKeys = {
  exists: ["vault", "exists"] as const,
  /** Este navegador está autorizado? Também não é segredo. */
  thisDevice: ["vault", "this-device"] as const,
  devices: ["vault-devices"] as const,
  /** Gravação de frase ou código novo. */
  change: ["vault", "change"] as const,
};

/**
 * Apaga da memória o que foi aberto. Fica só o que a tela da frase usa: que o
 * cofre existe (estava aberto, então existe) e se o aparelho é autorizado. Não
 * são segredo, e sem eles a tela recarregaria enquanto a pessoa digita.
 */
export function forgetOpenedData(client: QueryClient) {
  client.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== vaultKeys.exists[0] });
  client.setQueryData(vaultKeys.exists, true);
  client.getMutationCache().clear();
}
