import { beforeAll, describe, expect, it } from "vitest";
import { argon2id } from "@/shared/vault/crypto/argon2id";
import { generateRecoveryCode } from "@/shared/vault/crypto/recovery-code";
import { generateDataKey, importDataKey } from "@/shared/vault/crypto/sealed-record";
import { wrapWithPassphrase, wrapWithRecoveryCode } from "@/shared/vault/crypto/wrapped-key";
import { createVaultSession, type VaultSession } from "@/shared/vault/vault-session";
import type { BackupContent } from "./backup-content";
import { createBackupFile, openBackupFile, readBackupFile, type BackupKeys } from "./backup-file";

const OWNER = "00000000-0000-4000-8000-00000000000a";
const PASSPHRASE = "abacate abaixo abalar abater abduzir";
const CREATED_AT = "2026-12-29T12:00:00.000Z";
const code = generateRecoveryCode();

const content: BackupContent = {
  customers: [
    {
      id: "c1",
      is_active: true,
      created_at: "2026-07-01T12:00:00+00:00",
      content: { name: "Marina Lopes", email: "marina@exemplo.com", phone: null, notes: "Prefere manhã." },
    },
  ],
  plans: [
    {
      id: "p1",
      customer_id: "c1",
      type: "PACKAGE",
      amount: 723.45,
      amount_mode: "TOTAL",
      occurrences_per_month: 4,
      start_date: "2026-07-10",
      end_date: null,
      is_active: true,
      created_at: "2026-07-01T12:00:00+00:00",
    },
  ],
  payments: [],
  slots: [
    {
      id: "s1",
      customer_id: "c1",
      start_time: "16:30:00",
      start_date: "2026-07-14",
      end_date: null,
      created_at: "2026-07-01T12:00:00+00:00",
    },
  ],
  appointments: [],
  profile: {
    content: {
      name: "Clara Exemplo",
      document: null,
      practice: "PSYCHOANALYSIS" as const,
      psychologyTitle: null,
      crp: null,
      isCrpActive: false,
      otherTitle: null,
      otherRegistration: null,
      serviceName: "Sessão de psicanálise",
    },
  },
  notes: [],
  noteVersions: [],
  anamneses: [],
};

let vault: VaultSession;
let keys: BackupKeys;
let text: string;

beforeAll(async () => {
  const raw = generateDataKey();
  keys = {
    passphrase: await wrapWithPassphrase(raw, PASSPHRASE, OWNER, argon2id),
    recovery: await wrapWithRecoveryCode(raw, code, OWNER),
  };
  vault = createVaultSession();
  vault.open(await importDataKey(raw), OWNER);
  text = await createBackupFile({ vault, content, keys, createdAt: CREATED_AT });
});

const open = (file: string, secret: Parameters<typeof openBackupFile>[1] = { passphrase: PASSPHRASE }) =>
  openBackupFile(readBackupFile(file), secret, argon2id);

const changed = (change: object) => JSON.stringify({ ...JSON.parse(text), ...change });

describe("arquivo da cópia de segurança", () => {
  it("abre com a frase ou com o código, sem o servidor", async () => {
    expect(await open(text)).toEqual(content);
    expect(await open(text, { code })).toEqual(content);
  });

  it("não mostra nada em texto aberto, nem valores e datas de cobrança", () => {
    expect(text).not.toMatch(/marina|lopes|manhã|723|2026-07|16:30|PACKAGE|clara|psicaná/i);
  });

  it("diz de quando é antes de abrir", () => {
    expect(readBackupFile(text).createdAt).toBe(CREATED_AT);
  });

  it("frase ou código errado não abre", async () => {
    const wrong = { code: "vault_wrong_secret" };
    await expect(open(text, { passphrase: "outra frase bem comprida" })).rejects.toMatchObject(wrong);
    await expect(open(text, { code: generateRecoveryCode() })).rejects.toMatchObject(wrong);
  });

  it("percebe arquivo alterado", async () => {
    const { sealed } = JSON.parse(text) as { sealed: string };
    const flipped = sealed.slice(0, 50) + (sealed[50] === "A" ? "B" : "A") + sealed.slice(51);
    for (const change of [
      { sealed: flipped },
      { sealed: sealed.slice(0, -40) },
      { createdAt: "2027-01-01T00:00:00.000Z" },
      { keys: { ...keys, passphrase: { ...keys.passphrase, kdf: null } } },
    ]) {
      await expect(open(changed(change))).rejects.toMatchObject({ code: "backup_damaged" });
    }
  });

  it("abre com a frase mesmo se a cópia do código não veio", async () => {
    const file = changed({ keys: { passphrase: keys.passphrase, recovery: null } });
    expect(await open(file)).toEqual(content);
    await expect(open(file, { code })).rejects.toMatchObject({ code: "vault_wrong_secret" });
  });

  // Não trocar os nomes fixos: é o formato dos arquivos que já foram baixados.
  it("abre um arquivo da versão 1, que não tinha agenda", async () => {
    const { customers, plans, payments } = content;
    const old = { customers, plans, payments };
    const file = {
      app: "poltrona",
      kind: "backup",
      v: 1,
      createdAt: CREATED_AT,
      ownerId: OWNER,
      keys,
      sealed: await vault.seal("backup:v1", CREATED_AT, old),
    };
    expect(await open(JSON.stringify(file))).toEqual({ ...old, slots: [], appointments: [], profile: null, notes: [], noteVersions: [], anamneses: [] });
  });

  it("abre um arquivo da versão 2, que não tinha perfil", async () => {
    const { customers, plans, payments, slots, appointments } = content;
    const old = { customers, plans, payments, slots, appointments };
    const file = {
      app: "poltrona",
      kind: "backup",
      v: 2,
      createdAt: CREATED_AT,
      ownerId: OWNER,
      keys,
      sealed: await vault.seal("backup:v2", CREATED_AT, old),
    };
    expect(await open(JSON.stringify(file))).toEqual({ ...old, profile: null, notes: [], noteVersions: [], anamneses: [] });
  });

  it("abre um arquivo da versão 3, que não tinha evoluções", async () => {
    const { customers, plans, payments, slots, appointments, profile } = content;
    const old = { customers, plans, payments, slots, appointments, profile };
    const file = {
      app: "poltrona",
      kind: "backup",
      v: 3,
      createdAt: CREATED_AT,
      ownerId: OWNER,
      keys,
      sealed: await vault.seal("backup:v3", CREATED_AT, old),
    };
    expect(await open(JSON.stringify(file))).toEqual({ ...old, notes: [], noteVersions: [], anamneses: [] });
  });

  it("avisa às versões antigas que tem mais coisa", () => {
    expect(readBackupFile(text).v).toBe(5);
  });

  it.each([
    ["vazio", ""],
    ["imagem", "\u0089PNG\r\n"],
    ["nulo", "null"],
    ["lista", "[]"],
    ["de outro programa", '{"app":"outro","v":1}'],
    ["cortado no meio", '{"app":"poltrona","kind":"backup","v":1,"createdAt":"2026'],
    ["sem conteúdo", '{"app":"poltrona","kind":"backup","v":1}'],
  ])("recusa arquivo %s", (_, file) => {
    expect(() => readBackupFile(file)).toThrow(expect.objectContaining({ code: "backup_not_a_copy" }));
  });

  it("recusa uma versão que ainda não conhece, em vez de ignorar o que falta", () => {
    expect(() => readBackupFile(changed({ v: 99 }))).toThrow(
      expect.objectContaining({ code: "backup_newer_version" }),
    );
  });

  it("não monta com o cofre trancado", async () => {
    const locked = createVaultSession();
    await expect(
      createBackupFile({ vault: locked, content, keys, createdAt: CREATED_AT }),
    ).rejects.toMatchObject({ code: "vault_locked" });
  });
});
