import { useState } from "react";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { formatFullDay } from "@/shared/utils/date";
import { useRemoveDevice, useVaultDevices } from "../hooks/use-vault-devices";

export function DeviceList() {
  const { data: devices, isLoading, isError } = useVaultDevices();
  const remove = useRemoveDevice();
  const [removingId, setRemovingId] = useState<string | null>(null);

  if (isLoading) return <p className="w-full text-muted-foreground">Carregando aparelhos…</p>;
  if (isError || !devices) {
    return <p className="w-full text-muted-foreground">Não foi possível carregar os aparelhos.</p>;
  }

  const removing = devices.find(({ id }) => id === removingId);

  return (
    <div className="w-full space-y-3">
      <ConfirmDialog
        open={!!removing}
        title={`Remover ${removing?.isCurrent ? "este aparelho" : (removing?.name ?? "")}?`}
        confirmLabel="Remover"
        isPending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing, { onSuccess: () => setRemovingId(null) })}
        onClose={() => setRemovingId(null)}
      >
        Nele não vai mais dar para recuperar a frase com o código por e-mail. Para autorizar de novo, é
        preciso abrir o cofre com a frase.
      </ConfirmDialog>
      {devices.length > 0 && (
        <ul className="divide-y divide-border rounded-md border border-border">
          {devices.map((device) => (
            <li key={device.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div>
                <p className="flex flex-wrap items-center gap-2 font-medium">
                  {device.name}
                  {device.isCurrent && <Badge variant="secondary">Este aparelho</Badge>}
                </p>
                <p className="text-sm text-muted-foreground">
                  Autorizado em {formatFullDay(new Date(device.createdAt))}
                </p>
              </div>
              <Button
                variant="outline"
                aria-label={`Remover ${device.name}${device.isCurrent ? ", este aparelho" : ""}`}
                disabled={remove.isPending}
                onClick={() => setRemovingId(device.id)}
              >
                Remover
              </Button>
            </li>
          ))}
        </ul>
      )}
      {!devices.some((device) => device.isCurrent) && (
        <p className="text-muted-foreground">
          Este aparelho não está autorizado. Para autorizar, tranque o cofre e abra de novo com a frase.
        </p>
      )}
    </div>
  );
}
