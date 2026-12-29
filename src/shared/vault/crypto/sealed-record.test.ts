import { describe, expect, it } from "vitest";
import { fromBase64Url, toBase64Url } from "./encoding";
import { generateDataKey, importDataKey, openRecord, sealRecord, type RecordPlace } from "./sealed-record";

const place: RecordPlace = { table: "customers", id: "paciente-1", ownerId: "conta-1" };
const value = { name: "Marina Lopes", notes: "Prefere confirmar por mensagem. ção 🙂" };
const newKey = () => importDataKey(generateDataKey());

describe("registro cifrado", () => {
  it("abre o que selou", async () => {
    const key = await newKey();
    expect(await openRecord(key, place, await sealRecord(key, place, value))).toEqual(value);
  });

  it("não deixa nada legível e nunca repete o resultado", async () => {
    const key = await newKey();
    const [first, second] = [await sealRecord(key, place, value), await sealRecord(key, place, value)];

    expect(first).toMatch(/^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$/);
    expect(first).not.toBe(second);
    expect(first.split(".")[1]).not.toBe(second.split(".")[1]);
  });

  it("esconde o tamanho do conteúdo", async () => {
    const key = await newKey();
    const size = async (content: unknown) =>
      fromBase64Url((await sealRecord(key, place, content)).split(".")[2]!).length;

    expect(await size({ name: "Lia" })).toBe(await size({ name: "Maria Aparecida dos Santos Oliveira" }));
    expect(((await size({ notes: "x".repeat(900) })) - 16) % 256).toBe(0);
  });

  it.each([
    ["outra linha", { ...place, id: "paciente-2" }],
    ["outra tabela", { ...place, table: "payments" }],
    ["outra conta", { ...place, ownerId: "conta-2" }],
    ["campos que se confundem", { table: "customers", id: "paciente-1:conta-1", ownerId: "" }],
  ])("não abre em %s", async (_name, other) => {
    const key = await newKey();
    const sealed = await sealRecord(key, place, value);
    await expect(openRecord(key, other, sealed)).rejects.toMatchObject({ code: "vault_unreadable" });
  });

  it("não abre com outra chave", async () => {
    const sealed = await sealRecord(await newKey(), place, value);
    await expect(openRecord(await newKey(), place, sealed)).rejects.toMatchObject({
      code: "vault_unreadable",
    });
  });

  it("não abre se qualquer parte mudar", async () => {
    const key = await newKey();
    const sealed = await sealRecord(key, place, value);
    const [version, iv, content] = sealed.split(".") as [string, string, string];
    const flip = (text: string, index: number) => {
      const bytes = fromBase64Url(text);
      bytes[index]! ^= 1;
      return toBase64Url(bytes);
    };

    for (const broken of [
      `v2.${iv}.${content}`,
      `${version}.${flip(iv, 0)}.${content}`,
      `${version}.${iv}.${flip(content, 0)}`,
      `${version}.${iv}.${flip(content, fromBase64Url(content).length - 1)}`,
      `${version}.${iv}`,
      `${sealed}.x`,
      "Marina Lopes",
      "",
    ]) {
      await expect(openRecord(key, place, broken)).rejects.toMatchObject({ code: "vault_unreadable" });
    }
  });

  it("a chave em uso não pode ser copiada", async () => {
    const key = await newKey();
    expect(key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("raw", key)).rejects.toBeDefined();
  });
});
