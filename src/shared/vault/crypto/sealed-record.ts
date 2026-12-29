import { VaultError } from "../vault-error";
import { fromBase64Url, randomBytes, toBase64Url, utf8, type Bytes } from "./encoding";

/** Onde o conteúdo mora. Entra na cifra: em qualquer outro lugar, ele não abre. */
export type RecordPlace = { table: string; id: string; ownerId: string };

const VERSION = "v1";
const IV_BYTES = 12;
const KEY_BYTES = 32;
/** O conteúdo é completado até um múltiplo disto, para o tamanho não revelar o texto. */
const BLOCK_BYTES = 256;

const algorithm = (iv: Bytes, place: RecordPlace) => ({
  name: "AES-GCM",
  iv,
  // JSON separa os campos sem ambiguidade.
  additionalData: utf8(JSON.stringify(["poltrona", VERSION, place.table, place.id, place.ownerId])),
});

/** Cifra bytes no formato `v1.<iv>.<cifrado>`, amarrados ao lugar. */
export async function sealBytes(key: CryptoKey, place: RecordPlace, bytes: Bytes): Promise<string> {
  const iv = randomBytes(IV_BYTES);
  const content = await crypto.subtle.encrypt(algorithm(iv, place), key, bytes);
  return [VERSION, toBase64Url(iv), toBase64Url(new Uint8Array(content))].join(".");
}

export async function openBytes(key: CryptoKey, place: RecordPlace, sealed: string): Promise<Bytes> {
  try {
    const [version, iv, content, ...rest] = sealed.split(".");
    if (version !== VERSION || !iv || !content || rest.length > 0) throw new Error("formato");

    const ivBytes = fromBase64Url(iv);
    if (ivBytes.length !== IV_BYTES) throw new Error("formato");

    return new Uint8Array(
      await crypto.subtle.decrypt(algorithm(ivBytes, place), key, fromBase64Url(content)),
    );
  } catch {
    // Sem detalhe: adulterado, trocado de lugar ou de outra chave dão no mesmo.
    throw new VaultError("vault_unreadable");
  }
}

export async function sealRecord(key: CryptoKey, place: RecordPlace, value: unknown): Promise<string> {
  const json = utf8(JSON.stringify(value));
  // Espaços no fim não mudam o JSON.
  const padded = new Uint8Array(Math.ceil(json.length / BLOCK_BYTES) * BLOCK_BYTES).fill(0x20);
  padded.set(json);
  return sealBytes(key, place, padded);
}

export async function openRecord<T>(key: CryptoKey, place: RecordPlace, sealed: string): Promise<T> {
  return JSON.parse(new TextDecoder().decode(await openBytes(key, place, sealed))) as T;
}

/** Chave que cifra todo o conteúdo. Só existe aberta na memória do navegador. */
export const generateDataKey = (): Bytes => randomBytes(KEY_BYTES);

/** A versão em uso não pode ser exportada, nem por código da própria página. */
export function importDataKey(raw: Bytes): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
