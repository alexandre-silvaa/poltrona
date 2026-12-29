import { useSyncExternalStore } from "react";
import { vault } from "@/shared/vault/vault-session";
import { useVaultLock } from "../hooks/use-vault-lock";

/**
 * Vigia o cofre aberto. Fica fora das rotas de propósito: se uma tela quebrar,
 * a tranca por falta de uso continua valendo.
 */
export function VaultLock() {
  return useSyncExternalStore(vault.subscribe, vault.isOpen) ? <Watch /> : null;
}

function Watch() {
  useVaultLock();
  return null;
}
