import { openRecord, sealRecord } from "./crypto/sealed-record";
import { VaultError } from "./vault-error";

type OpenVault = { key: CryptoKey; ownerId: string };

/**
 * Guarda a chave aberta só na memória desta página. Recarregar ou trancar a
 * descarta, e aí nada mais é cifrado nem aberto.
 */
export function createVaultSession() {
  let current: OpenVault | null = null;
  const listeners = new Set<() => void>();

  const change = (next: OpenVault | null) => {
    current = next;
    for (const listener of listeners) listener();
  };

  async function withVault<T>(work: (vault: OpenVault) => Promise<T>): Promise<T> {
    const vault = current;
    if (!vault) throw new VaultError("vault_locked");
    const result = await work(vault);
    // Trancou no meio do caminho: o resultado não pode voltar para a tela.
    if (current !== vault) throw new VaultError("vault_locked");
    return result;
  }

  const unseal = <T>(table: string, id: string, sealed: string) =>
    withVault(({ key, ownerId }) => openRecord<T>(key, { table, id, ownerId }, sealed));

  return {
    open: (key: CryptoKey, ownerId: string) => change({ key, ownerId }),

    lock: () => {
      if (current) change(null);
    },

    isOpen: () => current !== null,

    ownerId: () => {
      if (!current) throw new VaultError("vault_locked");
      return current.ownerId;
    },

    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    seal: (table: string, id: string, value: unknown) =>
      withVault(({ key, ownerId }) => sealRecord(key, { table, id, ownerId }, value)),

    unseal,

    /** `null` se o conteúdo não abre. Para listas: um registro ruim não derruba os outros. */
    tryUnseal: async <T>(table: string, id: string, sealed: string): Promise<T | null> => {
      try {
        return await unseal<T>(table, id, sealed);
      } catch (error) {
        if (error instanceof VaultError && error.code === "vault_unreadable" && current) return null;
        throw error;
      }
    },
  };
}

export type VaultSession = ReturnType<typeof createVaultSession>;

/** O cofre desta página. */
export const vault = createVaultSession();
