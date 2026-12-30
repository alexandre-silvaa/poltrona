import { createDeviceSecret, unwrapWithDevice, wrapWithDevice } from "@/shared/vault/crypto/device-key";
import type { Bytes } from "@/shared/vault/crypto/encoding";
import { VaultError } from "@/shared/vault/vault-error";
import type { VaultDeviceRepository } from "../repository/create-vault-device-repository";

/** O que este navegador guarda: qual aparelho ele é e a metade que só ele tem. */
export type SavedDevice = { id: string; secret: CryptoKey };

export type DeviceStore = {
  load: (ownerId: string) => Promise<SavedDevice | null>;
  save: (ownerId: string, device: SavedDevice) => Promise<void>;
  remove: (ownerId: string) => Promise<void>;
};

type DeviceAccessOptions = {
  repository: Pick<VaultDeviceRepository, "list" | "add" | "release">;
  store: DeviceStore;
  ownerId: string;
  name: string;
};

export function createDeviceAccess({ repository, store, ownerId, name }: DeviceAccessOptions) {
  /** O aparelho desta conta, se ainda estiver na lista do servidor. */
  async function currentId(): Promise<string | null> {
    const saved = await store.load(ownerId);
    if (!saved) return null;
    return (await repository.list()).some(({ id }) => id === saved.id) ? saved.id : null;
  }

  return {
    currentId,
    isAuthorized: async () => (await currentId()) !== null,

    async authorize(raw: Bytes): Promise<void> {
      const device = { id: crypto.randomUUID(), secret: await createDeviceSecret() };
      const wrapped = await wrapWithDevice(raw, device.secret, { deviceId: device.id, ownerId });
      // Primeiro aqui: se o servidor falhar, sobra um segredo que não abre nada.
      // Ao contrário, sobraria na lista um aparelho que não existe.
      await store.save(ownerId, device);
      await repository.add({ id: device.id, name, ...wrapped });
    },

    /** Abre a cópia deste aparelho com o código que chegou por e-mail. */
    async unwrap(email: string, code: string): Promise<Bytes> {
      const saved = await store.load(ownerId);
      if (!saved) throw new VaultError("vault_device_removed");
      const wrapped = await repository.release({ email, code, deviceId: saved.id });
      return unwrapWithDevice(wrapped, saved.secret, { deviceId: saved.id, ownerId });
    },
  };
}

export type DeviceAccess = ReturnType<typeof createDeviceAccess>;
