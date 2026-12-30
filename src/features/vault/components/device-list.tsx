import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { formatFullDay } from "@/shared/utils/date";
import { useRemoveDevice, useVaultDevices } from "../hooks/use-vault-devices";

export function DeviceList() {
  const { data: devices, isLoading, isError } = useVaultDevices();
  const remove = useRemoveDevice();

  if (isLoading) return <p className="w-full text-muted-foreground">Carregando aparelhos…</p>;
  if (isError || !devices) {
    return <p className="w-full text-muted-foreground">Não foi possível carregar os aparelhos.</p>;
  }

  return (
    <div className="w-full space-y-3">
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
                loading={remove.isPending && remove.variables.id === device.id}
                onClick={() => remove.mutate(device)}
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
