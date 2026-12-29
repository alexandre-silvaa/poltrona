export type VaultErrorCode = "vault_locked" | "vault_unreadable" | "vault_wrong_secret";

/** Falha do cofre. O texto para a pessoa fica em `supabase-errors.ts`, pelo código. */
export class VaultError extends Error {
  readonly code: VaultErrorCode;

  constructor(code: VaultErrorCode) {
    super(code);
    this.name = "VaultError";
    this.code = code;
  }
}
