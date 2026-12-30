import type { Argon2idInput } from "@/shared/vault/crypto/argon2id";
import type { Bytes } from "@/shared/vault/crypto/encoding";
import { importDataKey, openRecord } from "@/shared/vault/crypto/sealed-record";
import {
  unwrapWithPassphrase,
  unwrapWithRecoveryCode,
  type PassphraseWrap,
  type RecoveryWrap,
} from "@/shared/vault/crypto/wrapped-key";
import { VaultError } from "@/shared/vault/vault-error";
import type { VaultSession } from "@/shared/vault/vault-session";
import type { BackupContent } from "./backup-content";
import { BackupError } from "./backup-error";

/** As cópias embrulhadas da chave vão junto: o arquivo abre sem o servidor. */
export type BackupKeys = { passphrase: PassphraseWrap; recovery: RecoveryWrap | null };

export type BackupFile = {
  app: "poltrona";
  kind: "backup";
  v: number;
  createdAt: string;
  ownerId: string;
  keys: BackupKeys;
  sealed: string;
};

export type BackupSecret = { passphrase: string } | { code: string };

/**
 * Suba este número quando a cópia passar a levar mais coisa. Assim uma versão
 * antiga do aplicativo recusa o arquivo, em vez de restaurar só uma parte.
 * 1: pacientes, planos e cobranças. 2: agenda. 3: perfil. 4: evoluções.
 * 5: anamneses e sessões excluídas.
 */
const VERSION = 5;
/** Entra na cifra junto com a data e a conta: nenhuma das três pode ser trocada no arquivo. */
const tableOf = (version: number) => `backup:v${version}`;

type CreateOptions = {
  vault: VaultSession;
  content: BackupContent;
  keys: BackupKeys;
  createdAt: string;
};

export async function createBackupFile({ vault, content, keys, createdAt }: CreateOptions): Promise<string> {
  const file: BackupFile = {
    app: "poltrona",
    kind: "backup",
    v: VERSION,
    createdAt,
    ownerId: vault.ownerId(),
    keys,
    sealed: await vault.seal(tableOf(VERSION), createdAt, content),
  };
  return JSON.stringify(file);
}

export function readBackupFile(text: string): BackupFile {
  let file: Partial<BackupFile> | null;
  try {
    file = JSON.parse(text) as Partial<BackupFile> | null;
  } catch {
    throw new BackupError("backup_not_a_copy");
  }
  if (file?.app !== "poltrona" || file.kind !== "backup" || typeof file.v !== "number") {
    throw new BackupError("backup_not_a_copy");
  }
  if (file.v > VERSION) throw new BackupError("backup_newer_version");
  if (
    typeof file.createdAt !== "string" ||
    typeof file.ownerId !== "string" ||
    typeof file.sealed !== "string" ||
    !file.keys
  ) {
    throw new BackupError("backup_not_a_copy");
  }
  return file as BackupFile;
}

export async function openBackupFile(
  { v, createdAt, ownerId, keys, sealed }: BackupFile,
  secret: BackupSecret,
  derive?: (input: Argon2idInput) => Promise<Bytes>,
): Promise<BackupContent> {
  try {
    if ("code" in secret && !keys.recovery) throw new VaultError("vault_wrong_secret");
    const raw =
      "code" in secret
        ? await unwrapWithRecoveryCode(keys.recovery!, secret.code, ownerId)
        : await unwrapWithPassphrase(keys.passphrase, secret.passphrase, ownerId, derive);
    const key = await importDataKey(raw);
    raw.fill(0);
    const content = await openRecord<BackupContent>(
      key,
      { table: tableOf(v), id: createdAt, ownerId },
      sealed,
    );
    return {
      ...content,
      ...(v < 2 ? { slots: [], appointments: [] } : null),
      ...(v < 3 ? { profile: null } : null),
      ...(v < 4 ? { notes: [], noteVersions: [] } : null),
      ...(v < 5 ? { anamneses: [] } : null),
    };
  } catch (error) {
    if (error instanceof VaultError && error.code === "vault_unreadable") {
      throw new BackupError("backup_damaged");
    }
    throw error;
  }
}
