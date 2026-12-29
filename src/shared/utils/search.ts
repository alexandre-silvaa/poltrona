const toSearchable = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");

/** Procura sem ligar para acento, maiúscula ou espaço a mais. Busca vazia aceita tudo. */
export function matchesSearch(search: string, ...texts: (string | null | undefined)[]): boolean {
  const wanted = toSearchable(search);
  return !wanted || texts.some((text) => text && toSearchable(text).includes(wanted));
}
