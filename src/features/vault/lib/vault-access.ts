import type { Argon2idInput } from "@/shared/vault/crypto/argon2id";
import type { Bytes } from "@/shared/vault/crypto/encoding";
import { generateDataKey, importDataKey } from "@/shared/vault/crypto/sealed-record";
import {
  unwrapWithPassphrase,
  unwrapWithRecoveryCode,
  wrapWithPassphrase,
  wrapWithRecoveryCode,
} from "@/shared/vault/crypto/wrapped-key";
import { VaultError } from "@/shared/vault/vault-error";
import type { VaultSession } from "@/shared/vault/vault-session";
import type { VaultKeyRepository } from "../repository/create-vault-key-repository";

type VaultAccessOptions = {
  repository: VaultKeyRepository;
  vault: VaultSession;
  ownerId: string;
  /** Troca o cálculo da chave nos testes. */
  derive?: (input: Argon2idInput) => Promise<Bytes>;
};

export type OpenResult = {
  /** Abriu com uma frase ou código que já foi trocado. */
  usedOldSecret: boolean;
};

/**
 * Tenta da cópia mais nova para a mais antiga. As antigas continuam valendo de
 * propósito: quem invadir só o login pode criar cópias falsas, mas não impede o
 * dono de abrir.
 */
async function unwrapAny<T>(
  copies: { wrapped: T }[],
  unwrap: (wrapped: T) => Promise<Bytes>,
): Promise<{ raw: Bytes } & OpenResult> {
  for (const [index, { wrapped }] of copies.entries()) {
    try {
      return { raw: await unwrap(wrapped), usedOldSecret: index > 0 };
    } catch (error) {
      if (!(error instanceof VaultError)) throw error;
    }
  }
  throw new VaultError("vault_wrong_secret");
}

const nextVersion = (copies: { version: number }[]) => (copies[0]?.version ?? 0) + 1;

export function createVaultAccess({ repository, vault, ownerId, derive }: VaultAccessOptions) {
  async function open(raw: Bytes) {
    const key = await importDataKey(raw);
    raw.fill(0);
    vault.open(key, ownerId);
  }

  async function unwrapCurrent(passphrase: string) {
    const keys = await repository.list();
    const opened = await unwrapAny(keys.passphrase, (wrapped) =>
      unwrapWithPassphrase(wrapped, passphrase, ownerId, derive),
    );
    return { keys, ...opened };
  }

  return {
    /** Sorteia a chave, guarda as duas cópias embrulhadas e deixa o cofre aberto. */
    async create(passphrase: string, recoveryCode: string): Promise<void> {
      const raw = generateDataKey();
      await repository.create(
        await wrapWithPassphrase(raw, passphrase, ownerId, derive),
        await wrapWithRecoveryCode(raw, recoveryCode, ownerId),
      );
      await open(raw);
    },

    async openWithPassphrase(passphrase: string): Promise<OpenResult> {
      const { raw, usedOldSecret } = await unwrapCurrent(passphrase);
      await open(raw);
      return { usedOldSecret };
    },

    /** Abre com o código impresso e já troca a frase esquecida. */
    async recover(recoveryCode: string, newPassphrase: string): Promise<OpenResult> {
      const keys = await repository.list();
      const { raw, usedOldSecret } = await unwrapAny(keys.recovery, (wrapped) =>
        unwrapWithRecoveryCode(wrapped, recoveryCode, ownerId),
      );
      await repository.add(
        "passphrase",
        nextVersion(keys.passphrase),
        await wrapWithPassphrase(raw, newPassphrase, ownerId, derive),
      );
      await open(raw);
      return { usedOldSecret };
    },

    async changePassphrase(current: string, next: string): Promise<void> {
      const { keys, raw } = await unwrapCurrent(current);
      await repository.add(
        "passphrase",
        nextVersion(keys.passphrase),
        await wrapWithPassphrase(raw, next, ownerId, derive),
      );
      raw.fill(0);
    },

    async replaceRecoveryCode(passphrase: string, newCode: string): Promise<void> {
      const { keys, raw } = await unwrapCurrent(passphrase);
      await repository.add(
        "recovery",
        nextVersion(keys.recovery),
        await wrapWithRecoveryCode(raw, newCode, ownerId),
      );
      raw.fill(0);
    },
  };
}
