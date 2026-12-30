import { inflateRawSync } from "node:zlib";
import { PDFDocument } from "@cantoo/pdf-lib";
import { describe, expect, it } from "vitest";
import { createReceiptDocx } from "./receipt-docx";
import { createReceiptPdf } from "./receipt-pdf";
import { pngSize } from "./png";
import type { Receipt } from "./receipt";

/** PNG de 2 por 1. */
const LOGO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAD0lEQVR4nGP4sGDVfxAGABzTBnPX6il+AAAAAElFTkSuQmCC";

const receipt: Receipt = {
  title: "RECIBO DE PAGAMENTO NÚMERO 010 - Via cliente",
  body: [{ text: "Eu, " }, { text: "Conceição Exemplo", bold: true }, { text: ", recebi R$\u00a0190,00." }],
  statement: "Declaro.",
  placeAndDate: "Campinas/SP, 22 de dezembro de 2026.",
  signature: ["Conceição Exemplo", "CPF 111.444.777-35"],
  logo: LOGO,
  fileName: "recibo-010-2026-12-22",
};

/** Lê um arquivo de dentro do .docx, que é um zip. */
function readEntry(zip: Buffer, name: string) {
  for (let at = zip.indexOf("PK\x01\x02"); at >= 0; at = zip.indexOf("PK\x01\x02", at + 4)) {
    const nameLength = zip.readUInt16LE(at + 28);
    if (zip.toString("utf8", at + 46, at + 46 + nameLength) !== name) continue;
    const local = zip.readUInt32LE(at + 42);
    const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = zip.subarray(start, start + zip.readUInt32LE(at + 20));
    return (zip.readUInt16LE(at + 10) === 0 ? data : inflateRawSync(data)).toString("utf8");
  }
  throw new Error(`${name} não está no arquivo`);
}

describe("arquivos do recibo", () => {
  it("o PDF tem uma página A4 e o título do recibo", async () => {
    const pdf = await PDFDocument.load(await (await createReceiptPdf(receipt)).arrayBuffer());
    expect(pdf.getPageCount()).toBe(1);
    expect(Math.round(pdf.getPage(0).getWidth())).toBe(595);
    expect(pdf.getTitle()).toBe(receipt.title);
  });

  it("o PDF recusa letra que a fonte não tem, em vez de trocar em silêncio", async () => {
    const signature = ["Zoë Łukasz"];
    await expect(createReceiptPdf({ ...receipt, signature })).rejects.toMatchObject({
      code: "receipt_letter",
      message: expect.stringContaining("Ł") as string,
    });
  });

  it("o Word leva o texto inteiro, o negrito e a imagem", async () => {
    const zip = Buffer.from(await (await createReceiptDocx(receipt)).arrayBuffer());
    const xml = readEntry(zip, "word/document.xml");
    const text = xml.replace(/<[^>]+>/g, "");
    for (const part of [receipt.title, "Conceição Exemplo, recebi R$\u00a0190,00.", receipt.placeAndDate]) {
      expect(text).toContain(part);
    }
    expect(xml).toMatch(/<w:b\/>.*?Conceição Exemplo/);
    expect(xml).toContain("<w:drawing>");
  });

  it("sem logotipo, os dois saem", async () => {
    const plain = { ...receipt, logo: null };
    expect((await createReceiptPdf(plain)).size).toBeGreaterThan(500);
    expect((await createReceiptDocx(plain)).size).toBeGreaterThan(500);
  });

  it("mede a imagem", () => {
    expect(pngSize(LOGO)).toMatchObject({ width: 2, height: 1 });
  });
});
