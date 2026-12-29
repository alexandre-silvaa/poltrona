import { describe, expect, it, vi } from "vitest";
import { generateDataKey, importDataKey } from "./crypto/sealed-record";
import { createVaultSession } from "./vault-session";

const newKey = () => importDataKey(generateDataKey());
const locked = { code: "vault_locked" };

async function openSession() {
  const vault = createVaultSession();
  vault.open(await newKey(), "conta-1");
  return vault;
}

describe("sessão do cofre", () => {
  it("começa trancada e não cifra nem abre nada", async () => {
    const vault = createVaultSession();
    expect(vault.isOpen()).toBe(false);
    await expect(vault.seal("customers", "1", {})).rejects.toMatchObject(locked);
    await expect(vault.unseal("customers", "1", "v1.x.y")).rejects.toMatchObject(locked);
    await expect(vault.tryUnseal("customers", "1", "v1.x.y")).rejects.toMatchObject(locked);
  });

  it("aberta, cifra e abre", async () => {
    const vault = await openSession();
    const sealed = await vault.seal("customers", "1", { name: "Marina" });
    expect(await vault.unseal("customers", "1", sealed)).toEqual({ name: "Marina" });
  });

  it("esquece a chave ao trancar", async () => {
    const vault = await openSession();
    const sealed = await vault.seal("customers", "1", { name: "Marina" });
    vault.lock();
    expect(vault.isOpen()).toBe(false);
    await expect(vault.unseal("customers", "1", sealed)).rejects.toMatchObject(locked);
  });

  it("não entrega o que estava sendo aberto quando trancou", async () => {
    const vault = await openSession();
    const sealed = await vault.seal("customers", "1", { name: "Marina" });
    const opening = vault.unseal("customers", "1", sealed);
    vault.lock();
    await expect(opening).rejects.toMatchObject(locked);
  });

  it("nem se já tiver sido aberta de novo com outra chave", async () => {
    const vault = await openSession();
    const sealed = await vault.seal("customers", "1", { name: "Marina" });
    const other = await newKey();
    const opening = vault.tryUnseal("customers", "1", sealed);
    vault.lock();
    vault.open(other, "conta-2");
    await expect(opening).rejects.toMatchObject(locked);
  });

  it("separa conteúdo que não abre de cofre trancado", async () => {
    const vault = await openSession();
    const sealed = await vault.seal("customers", "1", { name: "Marina" });
    expect(await vault.tryUnseal("customers", "2", sealed)).toBeNull();
    await expect(vault.unseal("customers", "2", sealed)).rejects.toMatchObject({
      code: "vault_unreadable",
    });
  });

  it("avisa quem acompanha, uma vez por mudança", async () => {
    const vault = createVaultSession();
    const listener = vi.fn();
    const stop = vault.subscribe(listener);

    vault.lock();
    expect(listener).not.toHaveBeenCalled();
    vault.open(await newKey(), "conta-1");
    vault.lock();
    vault.lock();
    expect(listener).toHaveBeenCalledTimes(2);

    stop();
    vault.open(await newKey(), "conta-1");
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
