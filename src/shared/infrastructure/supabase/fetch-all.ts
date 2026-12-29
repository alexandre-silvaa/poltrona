import type { PostgrestError } from "@supabase/supabase-js";

const PAGE_SIZE = 1000;

type Page<T> = { data: T[] | null; count: number | null; error: PostgrestError | null };

/**
 * Traz todas as linhas. O servidor limita quantas devolve por vez, e sem isto as
 * que passassem do limite sumiriam sem aviso. A consulta precisa de `count: "exact"`
 * e de uma ordem fixa.
 */
export async function fetchAll<T>(getPage: (from: number, to: number) => PromiseLike<Page<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, count, error } = await getPage(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data?.length || rows.length >= (count ?? 0)) return rows;
  }
}
