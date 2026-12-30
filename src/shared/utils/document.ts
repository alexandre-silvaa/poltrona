/** Como o documento é guardado: sem pontuação e em maiúsculas. */
export const normalizeDocument = (value: string) => value.replace(/[\s./-]/g, "").toUpperCase();

/** Módulo 11. Cada letra vale o código ASCII menos 48, regra do CNPJ emitido desde julho de 2026. */
function checkDigit(text: string, maxWeight: number) {
  const sum = [...text]
    .reverse()
    .reduce((total, char, index) => total + (char.charCodeAt(0) - 48) * (2 + (index % (maxWeight - 1))), 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

function hasValidDigits(document: string, maxWeight: number) {
  // Tudo igual passa na conta, mas não existe.
  if (new Set(document).size === 1) return false;
  const base = document.slice(0, -2);
  const first = checkDigit(base, maxWeight);
  return document === `${base}${first}${checkDigit(`${base}${first}`, maxWeight)}`;
}

export function isCpf(value: string) {
  const document = normalizeDocument(value);
  return /^\d{11}$/.test(document) && hasValidDigits(document, 11);
}

export function isCnpj(value: string) {
  const document = normalizeDocument(value);
  return /^[0-9A-Z]{12}\d{2}$/.test(document) && hasValidDigits(document, 9);
}

/** "111.444.777-35" ou "12.ABC.345/01DE-35". O que não tem o tamanho de nenhum dos dois volta igual. */
export function formatDocument(value: string) {
  const document = normalizeDocument(value);
  if (document.length === 11) return document.replace(/^(.{3})(.{3})(.{3})(.{2})$/, "$1.$2.$3-$4");
  if (document.length === 14) return document.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, "$1.$2.$3/$4-$5");
  return value;
}
