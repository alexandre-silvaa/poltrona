import { useSyncExternalStore } from "react";
import { Loader2, RotateCw } from "lucide-react";
import { Outlet } from "react-router-dom";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Button } from "@/shared/components/ui/button";
import { isDemo } from "@/shared/demo/demo-mode";
import { vault } from "@/shared/vault/vault-session";
import { useVaultExists } from "../hooks/use-vault-access";
import { useIsDeviceAuthorized } from "../hooks/use-vault-devices";
import { CreateVault } from "./create-vault";
import { OpenVault } from "./open-vault";
import { SignOutButton } from "./sign-out-button";

/** Só monta as telas da conta com o cofre aberto. Na demonstração não há cofre. */
export function VaultGate() {
  return isDemo ? <Outlet /> : <AccountVaultGate />;
}

function AccountVaultGate() {
  const isOpen = useSyncExternalStore(vault.subscribe, vault.isOpen);
  return isOpen ? <Outlet /> : <Locked />;
}

function Locked() {
  const { data: exists, isLoading, refetch } = useVaultExists();
  // Espera as duas respostas, para a tela da frase não mudar depois de aberta.
  const { isLoading: isCheckingDevice, refetch: checkDevice } = useIsDeviceAuthorized();

  if (isLoading || isCheckingDevice) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-primary" aria-label="Carregando" />
      </div>
    );
  }

  // Sem resposta do servidor não dá para saber se já existe um cofre.
  if (exists === undefined) {
    return (
      <AuthShell
        title="Não deu para chegar ao cofre"
        description="Confira a conexão e tente de novo. Nada foi perdido."
        footer={<SignOutButton />}
      >
        <Button
          className="h-11 w-full text-base"
          onClick={() => {
            void checkDevice();
            void refetch();
          }}
        >
          <RotateCw />
          Tentar de novo
        </Button>
      </AuthShell>
    );
  }

  return exists ? <OpenVault /> : <CreateVault />;
}
