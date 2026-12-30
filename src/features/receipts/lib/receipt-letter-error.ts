export class ReceiptLetterError extends Error {
  readonly code = "receipt_letter";

  constructor(letter: string) {
    super(`O PDF não tem a letra "${letter}". Baixe em Word, que aceita todas.`);
    this.name = "ReceiptLetterError";
  }
}
