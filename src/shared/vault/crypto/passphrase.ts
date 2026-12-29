import { wordlist } from "@scure/bip39/wordlists/portuguese.js";

export const MIN_PASSPHRASE_LENGTH = 16;
const MIN_DISTINCT_CHARS = 8;
const MIN_WORDS = 4;
const WORDS = 5;

/** Cinco palavras de uma lista de 2048: 55 bits. O sorteio é uniforme, porque 2048 divide 65536. */
export function generatePassphrase(): string {
  const picks = crypto.getRandomValues(new Uint16Array(WORDS));
  return [...picks].map((pick) => wordlist[pick % wordlist.length]).join(" ");
}

/** O teclado do celular põe maiúscula e espaço sozinho; nada disso pode impedir a abertura. */
export function normalizePassphrase(text: string): string {
  return text.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");
}

/**
 * Motivo para recusar uma frase nova, ou `null` se ela serve.
 *
 * Contar palavras barra o que se testa primeiro: sequência de números, linha do
 * teclado, "senha" seguida de dígitos.
 */
export function checkPassphrase(text: string): string | null {
  const phrase = normalizePassphrase(text);
  const words = phrase.split(" ").filter((word) => /\p{L}{2}/u.test(word));
  if (new Set(words).size < MIN_WORDS) return `Use pelo menos ${MIN_WORDS} palavras diferentes`;
  if (phrase.length < MIN_PASSPHRASE_LENGTH) {
    return `A frase precisa de pelo menos ${MIN_PASSPHRASE_LENGTH} caracteres`;
  }
  if (new Set(phrase).size < MIN_DISTINCT_CHARS) return "Varie mais as letras da frase";
  return null;
}
