import type { Argon2idInput } from "@/shared/vault/crypto/argon2id";
import type { Bytes } from "@/shared/vault/crypto/encoding";
import { generateDataKey, importDataKey } from "@/shared/vault/crypto/sealed-record";
import {
  unwrapWithPassphrase,
  unwrapWithRecoveryCode,
  wrapWithPassphrase,
  wrapWithRecoveryCode,
  type PassphraseWrap,
  type RecoveryWrap,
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

export type RecoverResult = OpenResult & {
  /** `false`: o cofre abriu, mas a frase nova não foi gravada e não vale. */
  isPassphraseSaved: boolean;
};

const isConflict = (error: unknown) => (error as { code?: string } | null)?.code === "23505";

/**
 * Tenta da cópia mais nova para a mais antiga. As antigas continuam valendo de
 * propósito: quem invadir só o login pode criar cópias falsas, mas não impede o
 * dono de abrir.
 */
async function unwrapAny<T>(
  copies: { wrapped: T }[],
  unwrap: (wrapped: T) => Promise<Bytes>,
): Promise<{ raw: Bytes; wrapped: T } & OpenResult> {
  for (const [index, { wrapped }] of copies.entries()) {
    try {
      return { raw: await unwrap(wrapped), wrapped, usedOldSecret: index > 0 };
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

  /**
   * O código é sorteado na hora: se ele abre o cofre que já existe, foi esta
   * página que o criou e só a resposta se perdeu.
   */
  async function openOwnVault(recoveryCode: string): Promise<boolean> {
    try {
      const { recovery } = await repository.list();
      const { raw } = await unwrapAny(recovery, (wrapped) =>
        unwrapWithRecoveryCode(wrapped, recoveryCode, ownerId),
      );
      await open(raw);
      return true;
    } catch (error) {
      if (error instanceof VaultError) return false;
      throw error;
    }
  }

  return {
    /**
     * Sorteia a chave, guarda as duas cópias embrulhadas e deixa o cofre aberto.
     * Falha com `23505` se a conta já tiver um cofre criado em outro lugar.
     */
    async create(passphrase: string, recoveryCode: string): Promise<void> {
      const raw = generateDataKey();
      try {
        await repository.create(
          await wrapWithPassphrase(raw, passphrase, ownerId, derive),
          await wrapWithRecoveryCode(raw, recoveryCode, ownerId),
        );
      } catch (error) {
        raw.fill(0);
        if (isConflict(error) && (await openOwnVault(recoveryCode))) return;
        throw error;
      }
      await open(raw);
    },

    async openWithPassphrase(passphrase: string): Promise<OpenResult> {
      const { raw, usedOldSecret } = await unwrapCurrent(passphrase);
      await open(raw);
      return { usedOldSecret };
    },

    /**
     * Abre com o código impresso e já troca a frase esquecida. O código certo
     * abre sempre: não conseguir gravar a frase nova não pode parecer código errado.
     */
    async recover(recoveryCode: string, newPassphrase: string): Promise<RecoverResult> {
      const keys = await repository.list();
      const { raw, usedOldSecret } = await unwrapAny(keys.recovery, (wrapped) =>
        unwrapWithRecoveryCode(wrapped, recoveryCode, ownerId),
      );
      let isPassphraseSaved = true;
      try {
        await repository.add(
          "passphrase",
          nextVersion(keys.passphrase),
          await wrapWithPassphrase(raw, newPassphrase, ownerId, derive),
        );
      } catch {
        isPassphraseSaved = false;
      }
      await open(raw);
      return { usedOldSecret, isPassphraseSaved };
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

    /**
     * Cópias da chave que vão dentro da cópia de segurança. A da frase é a que
     * abriu agora, e não a mais nova: a mais nova pode ter outra frase.
     */
    async exportKeys(
      passphrase: string,
    ): Promise<{ passphrase: PassphraseWrap; recovery: RecoveryWrap | null }> {
      const { keys, raw, wrapped } = await unwrapCurrent(passphrase);
      raw.fill(0);
      return { passphrase: wrapped, recovery: keys.recovery[0]?.wrapped ?? null };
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
