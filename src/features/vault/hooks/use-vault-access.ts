import { useMemo } from "react";
import { useAuth } from "@/app/providers/auth.provider";
import { useAppQuery } from "@/shared/hooks/use-app-query";
import { vault } from "@/shared/vault/vault-session";
import { vaultKeys } from "../lib/forget-opened-data";
import { createVaultAccess } from "../lib/vault-access";
import { vaultKeyRepository } from "../repository/vault-key.repository";

export function useVaultAccess() {
  const { user } = useAuth();
  const ownerId = user?.id ?? "";
  return useMemo(
    () => createVaultAccess({ repository: vaultKeyRepository, vault, ownerId }),
    [ownerId],
  );
}

export function useVaultExists() {
  return useAppQuery({
    queryKey: vaultKeys.exists,
    queryFn: async () => (await vaultKeyRepository.list()).passphrase.length > 0,
    staleTime: Infinity,
  });
}
