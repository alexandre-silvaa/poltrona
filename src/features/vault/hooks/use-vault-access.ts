import { useMemo } from "react";
import { useAuth } from "@/app/providers/auth.provider";
import { useAppQuery } from "@/shared/hooks/use-app-query";
import { vault } from "@/shared/vault/vault-session";
import { vaultKeys } from "../lib/forget-opened-data";
import { createDeviceAccess } from "../lib/device-access";
import { deviceName } from "../lib/device-name";
import { deviceStore } from "../lib/device-store";
import { createVaultAccess } from "../lib/vault-access";
import { vaultDeviceRepository } from "../repository/vault-device.repository";
import { vaultKeyRepository } from "../repository/vault-key.repository";

export function useDeviceAccess() {
  const { user } = useAuth();
  const ownerId = user?.id ?? "";
  return useMemo(
    () =>
      createDeviceAccess({
        repository: vaultDeviceRepository,
        store: deviceStore,
        ownerId,
        name: deviceName(navigator),
      }),
    [ownerId],
  );
}

export function useVaultAccess() {
  const { user } = useAuth();
  const ownerId = user?.id ?? "";
  const devices = useDeviceAccess();
  return useMemo(
    () => createVaultAccess({ repository: vaultKeyRepository, vault, ownerId, devices }),
    [ownerId, devices],
  );
}

export function useVaultExists() {
  return useAppQuery({
    queryKey: vaultKeys.exists,
    queryFn: async () => (await vaultKeyRepository.list()).passphrase.length > 0,
    staleTime: Infinity,
  });
}
