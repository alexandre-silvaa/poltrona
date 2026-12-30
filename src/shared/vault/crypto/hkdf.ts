import { utf8, type Bytes } from "./encoding";

/** Segredo que só serve para derivar outras chaves. Não pode ser exportado. */
export function importHkdfSecret(secret: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
}

/** Só para segredos já aleatórios: uma frase precisa da conta lenta do Argon2id. */
export function deriveWrapKey(secret: CryptoKey, salt: Bytes, info: string): Promise<CryptoKey> {
  return crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt, info: utf8(info) },
    secret,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
