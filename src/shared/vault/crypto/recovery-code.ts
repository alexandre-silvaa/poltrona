import { randomBytes, type Bytes } from "./encoding";

// Base32 de Crockford: sem I, L, O e U, que se confundem ao ler no papel.
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const SECRET_BYTES = 16;
const DATA_CHARS = 26;
const CHECK_CHARS = 2;
// Primo menor que 32². Com ele, trocar uma letra ou inverter vizinhas sempre muda a conta.
const CHECK_MODULUS = 1021;

function checkOf(digits: number[]): number[] {
  const sum = digits.reduce((total, digit) => (total * 31 + digit + 1) % CHECK_MODULUS, 0);
  return [sum >> 5, sum & 31];
}

/** 128 bits em 7 grupos de 4, com verificador contra erro de digitação. */
export function formatRecoveryCode(secret: Uint8Array): string {
  const bits = [...secret].map((byte) => byte.toString(2).padStart(8, "0")).join("");
  const digits = Array.from({ length: DATA_CHARS }, (_, index) =>
    Number.parseInt(bits.slice(index * 5, index * 5 + 5).padEnd(5, "0"), 2),
  );
  return [...digits, ...checkOf(digits)]
    .map((digit) => ALPHABET[digit])
    .join("")
    .replace(/(.{4})(?!$)/g, "$1-");
}

export const generateRecoveryCode = (): string => formatRecoveryCode(randomBytes(SECRET_BYTES));

/** Desfaz as confusões comuns ao copiar do papel: O por 0, I ou L por 1, espaços e traços. */
export const normalizeRecoveryCode = (text: string): string =>
  text.toUpperCase().replace(/[\s-]/g, "").replaceAll("O", "0").replace(/[IL]/g, "1");

/** Devolve o segredo, ou `null` se o código estiver incompleto ou com erro de digitação. */
export function parseRecoveryCode(text: string): Bytes | null {
  const digits = [...normalizeRecoveryCode(text)].map((char) => ALPHABET.indexOf(char));
  if (digits.length !== DATA_CHARS + CHECK_CHARS || digits.includes(-1)) return null;

  const data = digits.slice(0, DATA_CHARS);
  if (checkOf(data).some((digit, index) => digit !== digits[DATA_CHARS + index])) return null;

  const bits = data.map((digit) => digit.toString(2).padStart(5, "0")).join("");
  if (bits.slice(SECRET_BYTES * 8).includes("1")) return null;

  return Uint8Array.from({ length: SECRET_BYTES }, (_, index) =>
    Number.parseInt(bits.slice(index * 8, index * 8 + 8), 2),
  );
}
