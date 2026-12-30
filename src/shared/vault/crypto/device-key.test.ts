import { describe, expect, it } from "vitest";
import { createDeviceSecret, unwrapWithDevice, wrapWithDevice } from "./device-key";
import { toBase64Url } from "./encoding";
import { generateDataKey } from "./sealed-record";

const place = { deviceId: "aparelho-1", ownerId: "conta-1" };
const wrong = { code: "vault_wrong_secret" };

describe("cópia da chave por aparelho", () => {
  it("abre com o segredo do aparelho e a parte do servidor", async () => {
    const raw = generateDataKey();
    const secret = await createDeviceSecret();
    const wrapped = await wrapWithDevice(raw, secret, place);

    expect(await unwrapWithDevice(wrapped, secret, place)).toEqual(raw);
    expect(JSON.stringify(wrapped)).not.toContain(toBase64Url(raw));
  });

  it("tem a forma que o banco aceita", async () => {
    const { sealed, serverPart } = await wrapWithDevice(generateDataKey(), await createDeviceSecret(), place);

    expect(sealed).toMatch(/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$/);
    expect(serverPart).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("não abre faltando uma das metades", async () => {
    const secret = await createDeviceSecret();
    const wrapped = await wrapWithDevice(generateDataKey(), secret, place);
    const other = await wrapWithDevice(generateDataKey(), secret, place);

    await expect(unwrapWithDevice(wrapped, await createDeviceSecret(), place)).rejects.toMatchObject(wrong);
    await expect(
      unwrapWithDevice({ ...wrapped, serverPart: other.serverPart }, secret, place),
    ).rejects.toMatchObject(wrong);
    await expect(unwrapWithDevice({ ...wrapped, serverPart: "?" }, secret, place)).rejects.toMatchObject(wrong);
  });

  it("não abre em outro aparelho nem em outra conta", async () => {
    const secret = await createDeviceSecret();
    const wrapped = await wrapWithDevice(generateDataKey(), secret, place);

    await expect(unwrapWithDevice(wrapped, secret, { ...place, deviceId: "2" })).rejects.toMatchObject(wrong);
    await expect(unwrapWithDevice(wrapped, secret, { ...place, ownerId: "2" })).rejects.toMatchObject(wrong);
  });

  it("não deixa copiar o segredo para fora do navegador", async () => {
    const secret = await createDeviceSecret();
    expect(secret.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("raw", secret)).rejects.toBeDefined();
  });
});
