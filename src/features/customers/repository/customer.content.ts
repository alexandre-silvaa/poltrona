import type { VaultSession } from "@/shared/vault/vault-session";
import type { CustomerContent } from "../types/customer.types";

const UNREADABLE = { name: "Registro que não abre", email: null, phone: null, notes: null, unreadable: true };

/** Abre o conteúdo de um paciente. Se não abrir, devolve um aviso no lugar do nome. */
export async function openCustomerContent(
  vault: VaultSession,
  row: { id: string; sealed: string },
): Promise<CustomerContent & { unreadable?: boolean }> {
  return (await vault.tryUnseal<CustomerContent>("customers", row.id, row.sealed)) ?? UNREADABLE;
}
