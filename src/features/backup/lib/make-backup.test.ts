import { beforeEach, describe, expect, it, vi } from "vitest";
import { argon2id } from "@/shared/vault/crypto/argon2id";
import { generateRecoveryCode } from "@/shared/vault/crypto/recovery-code";
import { generateDataKey, importDataKey } from "@/shared/vault/crypto/sealed-record";
import { wrapWithPassphrase, wrapWithRecoveryCode } from "@/shared/vault/crypto/wrapped-key";
import { createVaultSession } from "@/shared/vault/vault-session";
import type { BackupContent } from "./backup-content";
import { openBackupFile, readBackupFile, type BackupKeys } from "./backup-file";
import { backupFileName, isBackupOverdue, makeBackup } from "./make-backup";

const OWNER = "conta-1";
const PASSPHRASE = "abacate abaixo abalar abater abduzir";
const NOW = new Date("2026-12-29T12:00:00Z");
const content: BackupContent = {
  customers: [
    { id: "a", is_active: true, created_at: "", content: { name: "Marina", email: null, phone: null, notes: null } },
    { id: "b", is_active: true, created_at: "", content: null },
  ],
  plans: [],
  payments: [],
  slots: [],
  appointments: [],
  profile: null,
  notes: [],
  noteVersions: [],
  anamneses: [],
};

let vault: ReturnType<typeof createVaultSession>;
let keys: BackupKeys;

async function wrap(raw: Awaited<ReturnType<typeof generateDataKey>>): Promise<BackupKeys> {
  return {
    passphrase: await wrapWithPassphrase(raw, PASSPHRASE, OWNER, argon2id),
    recovery: await wrapWithRecoveryCode(raw, generateRecoveryCode(), OWNER),
  };
}

beforeEach(async () => {
  const raw = generateDataKey();
  keys = await wrap(raw);
  vault = createVaultSession();
  vault.open(await importDataKey(raw), OWNER);
});

const make = (options: { exportKeys?: () => Promise<BackupKeys>; readAll?: () => Promise<BackupContent> } = {}) =>
  makeBackup({
    access: { exportKeys: options.exportKeys ?? (async () => keys) },
    repository: { readAll: options.readAll ?? (async () => content) },
    vault,
    passphrase: PASSPHRASE,
    now: NOW,
    derive: argon2id,
  });

describe("montar a cópia", () => {
  it("devolve um arquivo que abre e diz o que não abriu", async () => {
    const backup = await make();
    expect(backup).toMatchObject({ createdAt: NOW.toISOString(), customers: 2, unreadable: 1 });
    expect(await openBackupFile(readBackupFile(backup.text), { passphrase: PASSPHRASE }, argon2id)).toEqual(content);
  });

  it("não entrega um arquivo que não abriria depois", async () => {
    const otherKeys = await wrap(generateDataKey());
    await expect(make({ exportKeys: async () => otherKeys })).rejects.toMatchObject({ code: "backup_damaged" });
  });

  it("com a frase errada, nem lê os pacientes", async () => {
    const readAll = vi.fn(async () => content);
    const exportKeys = () => Promise.reject(Object.assign(new Error(), { code: "vault_wrong_secret" }));
    await expect(make({ exportKeys, readAll })).rejects.toMatchObject({ code: "vault_wrong_secret" });
    expect(readAll).not.toHaveBeenCalled();
  });
});

describe("nome e prazo", () => {
  it("usa o dia local no nome", () => {
    expect(backupFileName(new Date(2026, 11, 29, 23, 50).toISOString())).toBe("poltrona-copia-2026-12-29.json");
  });

  it.each([
    ["nunca baixou", null, true],
    ["há 30 dias", "2026-11-29T12:00:00Z", false],
    ["há 31 dias", "2026-11-28T11:00:00Z", true],
    ["hoje", "2026-12-29T11:00:00Z", false],
    ["relógio adiantado", "2027-03-01T00:00:00Z", false],
  ])("%s", (_, last, expected) => {
    expect(isBackupOverdue(last, NOW)).toBe(expected);
  });
});
