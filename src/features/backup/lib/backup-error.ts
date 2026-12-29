export type BackupErrorCode =
  | "backup_not_a_copy"
  | "backup_newer_version"
  | "backup_damaged"
  | "backup_changed_while_reading";

/** Falha da cópia de segurança. O texto para a pessoa fica em `supabase-errors.ts`, pelo código. */
export class BackupError extends Error {
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode) {
    super(code);
    this.name = "BackupError";
    this.code = code;
  }
}
