import { AlignmentType, Document, ImageRun, Packer, Paragraph, TextRun } from "docx";
import { fitInside, pngSize } from "./png";
import type { Receipt } from "./receipt";

/** O Word mede a distância em vigésimos de ponto. */
const points = (value: number) => value * 20;

export async function createReceiptDocx(receipt: Receipt): Promise<Blob> {
  const { title, body, statement, placeAndDate, signature, logo } = receipt;
  const image = logo ? pngSize(logo) : null;

  const document = new Document({
    title,
    creator: signature[0],
    styles: { default: { document: { run: { font: "Arial", size: 24, language: { value: "pt-BR" } } } } },
    sections: [
      {
        properties: { page: { size: { width: points(595.3), height: points(841.9) } } },
        children: [
          ...(image
            ? [
                new Paragraph({
                  children: [
                    new ImageRun({ type: "png", data: image.bytes, transformation: fitInside(image, 240, 80) }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: points(24), after: points(30) },
            children: [new TextRun(title)],
          }),
          new Paragraph({
            alignment: AlignmentType.BOTH,
            children: body.map(({ text, bold }) => new TextRun({ text, bold })),
          }),
          new Paragraph({ alignment: AlignmentType.BOTH, children: [new TextRun(statement)] }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: points(26), after: points(56) },
            children: [new TextRun(placeAndDate)],
          }),
          new Paragraph({
            spacing: { after: points(14) },
            children: [new TextRun({ text: "Assinatura: ", bold: true }), new TextRun("_".repeat(42))],
          }),
          ...signature.map((text) => new Paragraph({ children: [new TextRun(text)] })),
        ],
      },
    ],
  });
  return Packer.toBlob(document);
}
