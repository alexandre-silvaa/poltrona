const UNITS = [
  "", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez",
  "onze", "doze", "treze", "quatorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove",
];
const TENS = ["", "", "vinte", "trinta", "quarenta", "cinquenta", "sessenta", "setenta", "oitenta", "noventa"];
const HUNDREDS = [
  "", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos", "seiscentos", "setecentos",
  "oitocentos", "novecentos",
];

function belowThousand(value: number): string {
  if (value === 100) return "cem";
  const rest = value % 100;
  const tens = rest < 20 ? UNITS[rest] : [TENS[Math.floor(rest / 10)], UNITS[rest % 10]].filter(Boolean).join(" e ");
  return [HUNDREDS[Math.floor(value / 100)], tens].filter(Boolean).join(" e ");
}

/** Número inteiro por extenso, até 999 milhões. */
export function integerInWords(value: number, feminine = false): string {
  if (value === 0) return "zero";
  const millions = Math.floor(value / 1_000_000);
  const thousands = Math.floor((value % 1_000_000) / 1000);
  const rest = value % 1000;

  const parts = [
    millions > 0 && `${belowThousand(millions)} ${millions === 1 ? "milhão" : "milhões"}`,
    thousands > 0 && (thousands === 1 ? "mil" : `${belowThousand(thousands)} mil`),
    rest > 0 && belowThousand(rest),
  ].filter((part) => part !== false);

  // "mil e cem", "mil e um", mas "mil duzentos e trinta".
  const last = rest || thousands;
  const joinsWithE = parts.length > 1 && (last < 100 || last % 100 === 0);
  const text = joinsWithE ? `${parts.slice(0, -1).join(" ")} e ${parts.at(-1)}` : parts.join(" ");
  return feminine ? text.replace(/\bum$/, "uma").replace(/\bdois$/, "duas") : text;
}

/** "cento e noventa reais" */
export function amountInWords(amount: number): string {
  const total = Math.round(amount * 100);
  const reais = Math.floor(total / 100);
  const cents = total % 100;
  const parts = [];
  if (reais > 0 || cents === 0) {
    const isRoundMillion = reais >= 1_000_000 && reais % 1_000_000 === 0;
    parts.push(`${integerInWords(reais)} ${isRoundMillion ? "de " : ""}${reais === 1 ? "real" : "reais"}`);
  }
  if (cents > 0) parts.push(`${integerInWords(cents)} ${cents === 1 ? "centavo" : "centavos"}`);
  return parts.join(" e ");
}
