import { VaultError } from "../vault-error";
import { argon2idInWorker } from "./argon2-in-worker";
import type { Argon2idInput } from "./argon2id";
import { fromBase64Url, randomBytes, toBase64Url, utf8, type Bytes } from "./encoding";
import { normalizePassphrase } from "./passphrase";
import { parseRecoveryCode } from "./recovery-code";
import { importDataKey, openBytes, sealBytes, type RecordPlace } from "./sealed-record";

/** A chave de dados, embrulhada com a frase. É o que fica no servidor. */
export type PassphraseWrap = {
  v: 1;
  kdf: { name: "argon2id"; salt: string; memoryKiB: number; iterations: number };
  sealed: string;
};

/** A mesma chave, embrulhada com o código impresso. */
export type RecoveryWrap = {
  v: 1;
  kdf: { name: "hkdf-sha256"; salt: string };
  sealed: string;
};

type Derive = (input: Argon2idInput) => Promise<Bytes>;

const SALT_BYTES = 16;
const MEMORY_KIB = 64 * 1024;
const ITERATIONS = 3;

const placeOf = (kind: "passphrase" | "recovery", ownerId: string): RecordPlace => ({
  table: "vault_keys",
  id: kind,
  ownerId,
});

const within = (value: number, min: number, max: number) => value >= min && value <= max;

async function openWrap(key: CryptoKey, place: RecordPlace, sealed: string): Promise<Bytes> {
  try {
    return await openBytes(key, place, sealed);
  } catch {
    throw new VaultError("vault_wrong_secret");
  }
}

export async function wrapWithPassphrase(
  raw: Bytes,
  passphrase: string,
  ownerId: string,
  derive: Derive = argon2idInWorker,
): Promise<PassphraseWrap> {
  const salt = randomBytes(SALT_BYTES);
  const key = await importDataKey(
    await derive({
      password: normalizePassphrase(passphrase),
      salt,
      memoryKiB: MEMORY_KIB,
      iterations: ITERATIONS,
    }),
  );
  return {
    v: 1,
    kdf: { name: "argon2id", salt: toBase64Url(salt), memoryKiB: MEMORY_KIB, iterations: ITERATIONS },
    sealed: await sealBytes(key, placeOf("passphrase", ownerId), raw),
  };
}

export async function unwrapWithPassphrase(
  wrapped: PassphraseWrap,
  passphrase: string,
  ownerId: string,
  derive: Derive = argon2idInWorker,
): Promise<Bytes> {
  const { v, kdf, sealed } = wrapped;
  // Vêm do servidor: um valor absurdo travaria o aparelho.
  if (
    v !== 1 ||
    kdf.name !== "argon2id" ||
    !/^[A-Za-z0-9_-]{22}$/.test(kdf.salt) ||
    !within(kdf.memoryKiB, 64 * 1024, 256 * 1024) ||
    !within(kdf.iterations, 3, 10)
  ) {
    throw new VaultError("vault_unreadable");
  }

  const key = await importDataKey(
    await derive({
      password: normalizePassphrase(passphrase),
      salt: fromBase64Url(kdf.salt),
      memoryKiB: kdf.memoryKiB,
      iterations: kdf.iterations,
    }),
  );
  return openWrap(key, placeOf("passphrase", ownerId), sealed);
}

/** O código já tem 128 bits aleatórios: não precisa de uma conta lenta. */
async function recoveryKey(secret: Bytes, salt: Bytes): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt, info: utf8("poltrona:v1:recovery") },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function wrapWithRecoveryCode(
  raw: Bytes,
  code: string,
  ownerId: string,
): Promise<RecoveryWrap> {
  const secret = parseRecoveryCode(code);
  if (!secret) throw new VaultError("vault_wrong_secret");

  const salt = randomBytes(SALT_BYTES);
  return {
    v: 1,
    kdf: { name: "hkdf-sha256", salt: toBase64Url(salt) },
    sealed: await sealBytes(await recoveryKey(secret, salt), placeOf("recovery", ownerId), raw),
  };
}

export async function unwrapWithRecoveryCode(
  wrapped: RecoveryWrap,
  code: string,
  ownerId: string,
): Promise<Bytes> {
  const secret = parseRecoveryCode(code);
  if (!secret) throw new VaultError("vault_wrong_secret");
  if (wrapped.v !== 1 || wrapped.kdf.name !== "hkdf-sha256") throw new VaultError("vault_unreadable");

  const key = await recoveryKey(secret, fromBase64Url(wrapped.kdf.salt));
  return openWrap(key, placeOf("recovery", ownerId), wrapped.sealed);
}
