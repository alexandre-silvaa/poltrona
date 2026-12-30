import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/app/providers/auth.provider";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { useAppQuery } from "@/shared/hooks/use-app-query";
import { deviceStore } from "../lib/device-store";
import { vaultKeys } from "../lib/forget-opened-data";
import { vaultDeviceRepository } from "../repository/vault-device.repository";
import { useDeviceAccess } from "./use-vault-access";

/** Este navegador está autorizado? `null`: não deu para saber, e a tela segue sem oferecer. */
export function useIsDeviceAuthorized() {
  const devices = useDeviceAccess();
  return useAppQuery({
    queryKey: vaultKeys.thisDevice,
    queryFn: () => devices.isAuthorized().catch(() => null),
    staleTime: Infinity,
  });
}

export function useVaultDevices() {
  const devices = useDeviceAccess();
  return useAppQuery({
    queryKey: vaultKeys.devices,
    queryFn: async () => {
      const [list, currentId] = await Promise.all([vaultDeviceRepository.list(), devices.currentId()]);
      return list.map((device) => ({ ...device, isCurrent: device.id === currentId }));
    },
  });
}

export function useRemoveDevice() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  return useAppMutation({
    mutationFn: async ({ id, isCurrent }: { id: string; isCurrent: boolean }) => {
      await vaultDeviceRepository.remove(id);
      if (isCurrent && user) await deviceStore.remove(user.id);
    },
    onSuccess: (_data, { isCurrent }) => {
      toast.success(
        isCurrent ? "Este aparelho não está mais autorizado." : "Aparelho removido.",
      );
      if (isCurrent) queryClient.setQueryData(vaultKeys.thisDevice, false);
      return queryClient.invalidateQueries({ queryKey: vaultKeys.devices });
    },
  });
}
