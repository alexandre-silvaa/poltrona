import { differenceInMilliseconds, format, subDays } from "date-fns";
import type { Argon2idInput } from "@/shared/vault/crypto/argon2id";
import type { Bytes } from "@/shared/vault/crypto/encoding";
import type { VaultSession } from "@/shared/vault/vault-session";
import { countUnreadable, type BackupContent } from "./backup-content";
import { BackupError } from "./backup-error";
import { createBackupFile, openBackupFile, readBackupFile, type BackupKeys } from "./backup-file";

const MAX_AGE_DAYS = 30;

type MakeBackupOptions = {
  access: { exportKeys(passphrase: string): Promise<BackupKeys> };
  repository: { readAll(): Promise<BackupContent> };
  vault: VaultSession;
  passphrase: string;
  now?: Date;
  /** Troca o cálculo da chave nos testes. */
  derive?: (input: Argon2idInput) => Promise<Bytes>;
};

export type Backup = { text: string; createdAt: string; customers: number; unreadable: number };

/** Monta o arquivo e o abre de novo: uma cópia que não abre só seria descoberta tarde demais. */
export async function makeBackup({
  access,
  repository,
  vault,
  passphrase,
  now = new Date(),
  derive,
}: MakeBackupOptions): Promise<Backup> {
  const keys = await access.exportKeys(passphrase);
  const content = await repository.readAll();
  const createdAt = now.toISOString();
  const text = await createBackupFile({ vault, content, keys, createdAt });

  const reopened = await openBackupFile(readBackupFile(text), { passphrase }, derive);
  if (JSON.stringify(reopened) !== JSON.stringify(content)) throw new BackupError("backup_damaged");

  return { text, createdAt, customers: content.customers.length, unreadable: countUnreadable(content) };
}

export const backupFileName = (createdAt: string) =>
  `poltrona-copia-${format(new Date(createdAt), "yyyy-MM-dd")}.json`;

export function isBackupOverdue(lastBackupAt: string | null, now = new Date()): boolean {
  if (lastBackupAt === null) return true;
  return differenceInMilliseconds(subDays(now, MAX_AGE_DAYS), new Date(lastBackupAt)) > 0;
}
