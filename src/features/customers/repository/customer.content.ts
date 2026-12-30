import type { VaultSession } from "@/shared/vault/vault-session";
import type { CustomerContent, StoredCustomerContent } from "../types/customer.types";

const NO_PERSONAL_DATA = { birthDate: null, cpf: null, guardian: null };
const UNREADABLE = {
  ...NO_PERSONAL_DATA,
  name: "Registro que não abre",
  email: null,
  phone: null,
  notes: null,
  unreadable: true,
};

/** Abre o conteúdo de um paciente. Se não abrir, devolve um aviso no lugar do nome. */
export async function openCustomerContent(
  vault: VaultSession,
  row: { id: string; sealed: string },
): Promise<CustomerContent & { unreadable?: boolean }> {
  const content = await vault.tryUnseal<StoredCustomerContent>("customers", row.id, row.sealed);
  return content ? { ...NO_PERSONAL_DATA, ...content } : UNREADABLE;
}
