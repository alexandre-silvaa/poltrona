import { integerInWords } from "@/shared/utils/number-in-words";

/** Daqui em diante, a expressão não vai para o plural: "sessões de psicanálise". */
const PREPOSITION = /^(de|do|da|em|no|na|com|para|por|a|ao|à)$/;
const INVARIABLE = new Set(["online", "on-line"]);
const COUNT_WORD = /^(uma?|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|quinze|dez\S+|vinte|trinta|e|\d+)$/;

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const isFeminine = (noun: string) => /(a|as|são|ção|sões|ções|análises?|dades?|gens?|gem)$/.test(noun);

function pluralOf(word: string) {
  if (INVARIABLE.has(word) || word.endsWith("s")) return word;
  if (word.endsWith("ão")) return word.replace(/ão$/, "ões");
  if (word.endsWith("m")) return word.replace(/m$/, "ns");
  if (/[aeou]l$/.test(word)) return word.replace(/l$/, "is");
  if (/[rz]$/.test(word)) return `${word}es`;
  return `${word}s`;
}

/**
 * "dois atendimentos psicanalíticos online", a partir do nome do atendimento no
 * perfil. É uma sugestão: a pessoa pode reescrever antes de emitir.
 */
export function serviceText(serviceName: string, count: number): string {
  const words = lowerFirst(serviceName.trim()).split(/\s+/);
  const feminine = isFeminine(words[0]!);
  if (count === 1) return [integerInWords(1, feminine), ...words].join(" ");

  const end = words.findIndex((word) => PREPOSITION.test(word));
  const plural = words.map((word, index) => (end === -1 || index < end ? pluralOf(word) : word));
  return [...(count > 1 ? [integerInWords(count, feminine)] : []), ...plural].join(" ");
}

/** "realizado", "realizadas"... conforme o atendimento descrito no texto. */
export function wereHeld(service: string, count: number): string {
  const noun = service.toLowerCase().split(/\s+/).find((word) => !COUNT_WORD.test(word)) ?? "";
  return `realizad${isFeminine(noun) ? "a" : "o"}${count === 1 ? "" : "s"}`;
}
