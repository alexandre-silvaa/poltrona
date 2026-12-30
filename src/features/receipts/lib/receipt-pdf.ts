import { PDFDocument, StandardFonts, type PDFFont } from "@cantoo/pdf-lib";
import { fitInside, pngSize } from "./png";
import type { Receipt } from "./receipt";
import { ReceiptLetterError } from "./receipt-letter-error";
import { layOut } from "./text-lines";

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 72;
const SIZE = 12;
const LINE = 15.5;

/** A fonte do PDF só tem as letras do português e de línguas próximas. */
function checkLetters(font: PDFFont, texts: string[]) {
  const known = new Set(font.getCharacterSet());
  for (const char of texts.join("")) {
    if (!known.has(char.codePointAt(0)!)) throw new ReceiptLetterError(char);
  }
}

export async function createReceiptPdf(receipt: Receipt): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const [regular, strong] = await Promise.all([
    pdf.embedFont(StandardFonts.Helvetica),
    pdf.embedFont(StandardFonts.HelveticaBold),
  ]);
  // O espaço que não quebra já fez o trabalho dele na divisão das linhas.
  const clean = (text: string) => text.replace(/\u00a0/g, " ").normalize("NFC");
  const { title, body, statement, placeAndDate, signature, logo } = receipt;
  checkLetters(regular, [title, ...body.map(({ text }) => text), statement, placeAndDate, ...signature].map(clean));

  pdf.setTitle(title);
  pdf.setLanguage("pt-BR");
  const page = pdf.addPage([A4.width, A4.height]);
  const width = A4.width - 2 * MARGIN;
  let y = A4.height - 115;

  // Letra por letra: a medida da palavra inteira desconta um ajuste que o desenho não aplica.
  const measure = (text: string, bold: boolean) =>
    [...clean(text)].reduce((sum, char) => sum + (bold ? strong : regular).widthOfTextAtSize(char, SIZE), 0);
  const write = (text: string, x: number, bold = false) =>
    page.drawText(clean(text), { x, y, size: SIZE, font: bold ? strong : regular });

  if (logo) {
    const image = await pdf.embedPng(logo);
    const size = fitInside(pngSize(logo), 180, 60);
    page.drawImage(image, { x: MARGIN, y: A4.height - 30 - size.height, ...size });
  }

  write(title, (A4.width - measure(title, false)) / 2);
  y -= 44;

  for (const runs of [body, [{ text: statement }]]) {
    for (const line of layOut(runs, width, measure)) {
      for (const word of line) {
        for (const piece of word.pieces) write(piece.text, MARGIN + word.x + piece.x, piece.bold);
      }
      y -= LINE;
    }
  }

  y -= 26;
  write(placeAndDate, A4.width - MARGIN - measure(placeAndDate, false));

  y -= 70;
  const label = "Assinatura: ";
  write(label, MARGIN, true);
  const start = MARGIN + measure(label, true);
  page.drawLine({ start: { x: start, y: y - 2 }, end: { x: start + 290, y: y - 2 }, thickness: 0.8 });

  y -= 28;
  for (const text of signature) {
    write(text, MARGIN);
    y -= LINE;
  }

  return new Blob([await pdf.save()], { type: "application/pdf" });
}
