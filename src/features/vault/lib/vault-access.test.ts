import { beforeEach, describe, expect, it } from "vitest";
import { argon2id } from "@/shared/vault/crypto/argon2id";
import { generateRecoveryCode } from "@/shared/vault/crypto/recovery-code";
import type { PassphraseWrap, RecoveryWrap } from "@/shared/vault/crypto/wrapped-key";
import { createVaultSession, type VaultSession } from "@/shared/vault/vault-session";
import type { VaultKeys, VaultKeyRepository } from "../repository/create-vault-key-repository";
import { createVaultAccess } from "./vault-access";

const OWNER = "conta-1";
const FIRST = "abacate abaixo abalar abater abduzir";
const SECOND = "outra frase bem comprida mesmo";

/** Guarda como o banco: só inclui, e recusa versão repetida. */
function createMemoryRepository() {
  const keys: VaultKeys = { passphrase: [], recovery: [] };
  const repository: VaultKeyRepository = {
    list: async () => structuredClone(keys),
    create: async (passphrase, recovery) => {
      if (keys.passphrase.length) throw Object.assign(new Error(), { code: "23505" });
      keys.passphrase.unshift({ version: 1, wrapped: passphrase });
      keys.recovery.unshift({ version: 1, wrapped: recovery });
    },
    add: async (kind, version, wrapped) => {
      if (keys[kind].some((key) => key.version === version)) {
        throw Object.assign(new Error(), { code: "23505" });
      }
      if (kind === "passphrase") {
        keys.passphrase.unshift({ version, wrapped: wrapped as PassphraseWrap });
      } else {
        keys.recovery.unshift({ version, wrapped: wrapped as RecoveryWrap });
      }
    },
  };
  return { keys, repository };
}

let vault: VaultSession;
let code: string;
let sealed: string;
let memory: ReturnType<typeof createMemoryRepository>;
let access: ReturnType<typeof createVaultAccess>;

const canRead = async () =>
  (await vault.unseal<{ name: string }>("customers", "1", sealed)).name === "Marina";

beforeEach(async () => {
  vault = createVaultSession();
  code = generateRecoveryCode();
  memory = createMemoryRepository();
  access = createVaultAccess({ repository: memory.repository, vault, ownerId: OWNER, derive: argon2id });
  await access.create(FIRST, code);
  sealed = await vault.seal("customers", "1", { name: "Marina" });
  vault.lock();
});

describe("chaves para a cópia de segurança", () => {
  it("leva a cópia da frase que abriu e a do código mais recente", async () => {
    await access.changePassphrase(FIRST, SECOND);
    const newCode = generateRecoveryCode();
    await access.replaceRecoveryCode(SECOND, newCode);
    const [newest, oldest] = memory.keys.passphrase;

    expect(await access.exportKeys(SECOND)).toEqual({
      passphrase: newest!.wrapped,
      recovery: memory.keys.recovery[0]!.wrapped,
    });
    expect((await access.exportKeys(FIRST)).passphrase).toEqual(oldest!.wrapped);
  });

  it("não entrega nada com a frase errada, nem abre o cofre", async () => {
    await expect(access.exportKeys(SECOND)).rejects.toMatchObject({ code: "vault_wrong_secret" });
    await access.exportKeys(FIRST);
    expect(vault.isOpen()).toBe(false);
  });
});

describe("abrir o cofre", () => {
  it("criar já deixa aberto e grava as duas cópias", async () => {
    const other = createVaultSession();
    const { repository, keys } = createMemoryRepository();
    await createVaultAccess({ repository, vault: other, ownerId: OWNER, derive: argon2id }).create(FIRST, code);
    expect(other.isOpen()).toBe(true);
    expect([keys.passphrase.length, keys.recovery.length]).toEqual([1, 1]);
  });

  it("abre com a frase certa e lê o que foi gravado antes", async () => {
    expect(await access.openWithPassphrase(FIRST)).toEqual({ usedOldSecret: false });
    expect(await canRead()).toBe(true);
  });

  it("não abre com a frase errada", async () => {
    await expect(access.openWithPassphrase(SECOND)).rejects.toMatchObject({ code: "vault_wrong_secret" });
    expect(vault.isOpen()).toBe(false);
  });

  it("repetir a criação depois de uma resposta perdida abre o cofre que já foi criado", async () => {
    await access.create(FIRST, code);
    expect(await canRead()).toBe(true);
    expect([memory.keys.passphrase.length, memory.keys.recovery.length]).toEqual([1, 1]);
  });

  it("não diz que deu certo se só a frase for igual: o código recém-mostrado não valeria", async () => {
    await expect(access.create(FIRST, generateRecoveryCode())).rejects.toMatchObject({ code: "23505" });
    expect(vault.isOpen()).toBe(false);
  });

  it("não cria outro cofre por cima", async () => {
    await expect(access.create(SECOND, generateRecoveryCode())).rejects.toMatchObject({ code: "23505" });
    expect(vault.isOpen()).toBe(false);
  });
});

describe("trocar a frase", () => {
  it("passa a abrir com a nova e lê os mesmos dados", async () => {
    await access.changePassphrase(FIRST, SECOND);
    vault.lock();
    expect(await access.openWithPassphrase(SECOND)).toEqual({ usedOldSecret: false });
    expect(await canRead()).toBe(true);
  });

  it("avisa quando a frase usada é antiga", async () => {
    await access.changePassphrase(FIRST, SECOND);
    vault.lock();
    expect(await access.openWithPassphrase(FIRST)).toEqual({ usedOldSecret: true });
  });

  it("exige a frase atual", async () => {
    await expect(access.changePassphrase(SECOND, FIRST)).rejects.toMatchObject({
      code: "vault_wrong_secret",
    });
    expect(memory.keys.passphrase).toHaveLength(1);
  });
});

describe("código de recuperação", () => {
  it("abre sem a frase e já define uma nova", async () => {
    expect(await access.recover(code, SECOND)).toEqual({ usedOldSecret: false, isPassphraseSaved: true });
    expect(await canRead()).toBe(true);
    vault.lock();
    await access.openWithPassphrase(SECOND);
    expect(await canRead()).toBe(true);
  });

  it.each(["54000", "23505", undefined])(
    "código certo abre mesmo se a frase nova não puder ser gravada (%s)",
    async (errorCode) => {
      memory.repository.add = async () => {
        throw Object.assign(new Error("falhou"), { code: errorCode });
      };
      expect(await access.recover(code, SECOND)).toEqual({ usedOldSecret: false, isPassphraseSaved: false });
      expect(await canRead()).toBe(true);
    },
  );

  it("recusa código errado sem gravar nada", async () => {
    await expect(access.recover(generateRecoveryCode(), SECOND)).rejects.toMatchObject({
      code: "vault_wrong_secret",
    });
    expect(memory.keys.passphrase).toHaveLength(1);
  });

  it("o código novo funciona", async () => {
    const next = generateRecoveryCode();
    await access.replaceRecoveryCode(FIRST, next);
    expect(await access.recover(next, SECOND)).toEqual({ usedOldSecret: false, isPassphraseSaved: true });
    expect(await canRead()).toBe(true);
  });
});

describe("alguém com o login tenta destruir o acesso", () => {
  const malformed = (real: PassphraseWrap | RecoveryWrap) => [
    null,
    "texto",
    [],
    { v: 1 },
    { ...real, kdf: null },
    { ...real, kdf: { ...real.kdf, salt: undefined } },
    { ...real, kdf: { ...real.kdf, salt: [real.kdf.salt] } },
    { ...real, kdf: { ...real.kdf, salt: 12 } },
    { ...real, kdf: { ...real.kdf, salt: "não é base64" } },
    { ...real, sealed: undefined },
    { ...real, sealed: [real.sealed] },
  ];

  it("cópia malformada da frase não impede o dono de abrir", async () => {
    const real = memory.keys.passphrase[0]!.wrapped;
    malformed(real).forEach((wrapped, index) =>
      memory.keys.passphrase.unshift({ version: index + 2, wrapped: wrapped as PassphraseWrap }),
    );
    await access.openWithPassphrase(FIRST);
    expect(await canRead()).toBe(true);
  });

  it("cópia malformada do código não impede o dono de recuperar", async () => {
    const real = memory.keys.recovery[0]!.wrapped;
    malformed(real).forEach((wrapped, index) =>
      memory.keys.recovery.unshift({ version: index + 2, wrapped: wrapped as RecoveryWrap }),
    );
    await access.recover(code, SECOND);
    expect(await canRead()).toBe(true);
  });

  it("falha do aparelho não vira frase errada", async () => {
    const broken = createVaultAccess({
      repository: memory.repository,
      vault,
      ownerId: OWNER,
      derive: async () => {
        throw new Error("sem memória");
      },
    });
    await expect(broken.openWithPassphrase(FIRST)).rejects.toThrow("sem memória");
  });

  it("cópias falsas por cima não impedem o dono de abrir", async () => {
    const real = memory.keys.passphrase[0]!.wrapped;
    memory.keys.passphrase.unshift(
      { version: 4, wrapped: { lixo: true } as unknown as PassphraseWrap },
      { version: 3, wrapped: { ...real, kdf: { ...real.kdf, memoryKiB: 9e9 } } },
      { version: 2, wrapped: { ...real, sealed: "v1.AAAAAAAAAAAAAAAA.AAAA" } },
    );
    await access.openWithPassphrase(FIRST);
    expect(await canRead()).toBe(true);
  });
});
