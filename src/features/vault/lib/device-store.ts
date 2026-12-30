import type { DeviceStore, SavedDevice } from "./device-access";

const DATABASE = "poltrona";
const STORE = "vault-device";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      // Só conta depois de gravado de verdade.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

/**
 * Segredo deste navegador, um por conta. Fica no IndexedDB porque só ele guarda
 * uma `CryptoKey` que não pode ser exportada.
 */
export const deviceStore: DeviceStore = {
  load: async (ownerId) =>
    (await run<SavedDevice | undefined>("readonly", (store) => store.get(ownerId))) ?? null,
  save: async (ownerId, device) => void (await run("readwrite", (store) => store.put(device, ownerId))),
  remove: async (ownerId) => void (await run("readwrite", (store) => store.delete(ownerId))),
};
