import { VaultError } from "../vault-error";
import { fromBase64Url, randomBytes, toBase64Url, type Bytes } from "./encoding";
import { deriveWrapKey, importHkdfSecret } from "./hkdf";
import { openBytes, sealBytes, type RecordPlace } from "./sealed-record";

/**
 * A chave de dados, embrulhada para um aparelho autorizado. Fica inteira no
 * servidor, que só a entrega com um código por e-mail, e não abre sem o segredo
 * guardado no aparelho.
 */
export type DeviceWrap = { sealed: string; serverPart: string };

type DevicePlace = { deviceId: string; ownerId: string };

const SECRET_BYTES = 32;
const INFO = "poltrona:v1:device";

const placeOf = ({ deviceId, ownerId }: DevicePlace): RecordPlace => ({
  table: "vault_devices",
  id: deviceId,
  ownerId,
});

/** Metade que nunca sai do aparelho: nem o código da própria página consegue copiá-la. */
export async function createDeviceSecret(): Promise<CryptoKey> {
  const bytes = randomBytes(SECRET_BYTES);
  const secret = await importHkdfSecret(bytes);
  bytes.fill(0);
  return secret;
}

export async function wrapWithDevice(
  raw: Bytes,
  secret: CryptoKey,
  place: DevicePlace,
): Promise<DeviceWrap> {
  const serverPart = randomBytes(SECRET_BYTES);
  const key = await deriveWrapKey(secret, serverPart, INFO);
  return { sealed: await sealBytes(key, placeOf(place), raw), serverPart: toBase64Url(serverPart) };
}

export async function unwrapWithDevice(
  { sealed, serverPart }: DeviceWrap,
  secret: CryptoKey,
  place: DevicePlace,
): Promise<Bytes> {
  try {
    const key = await deriveWrapKey(secret, fromBase64Url(serverPart), INFO);
    return await openBytes(key, placeOf(place), sealed);
  } catch {
    throw new VaultError("vault_wrong_secret");
  }
}
