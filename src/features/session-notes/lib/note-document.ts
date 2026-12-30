import type { NoteContent, NoteNode, OpenedNoteCopy, StoredNote } from "../types/session-note.types";

export const EMPTY_DOCUMENT: NoteNode = { type: "doc", content: [{ type: "paragraph" }] };

const hasText = (node: NoteNode): boolean =>
  !!node.text?.trim() || !!node.content?.some(hasText);

export const isEmptyDocument = (doc: NoteNode) => !hasText(doc);

/** Texto igual, seja qual for a ordem dos campos: o banco e o editor não a garantem. */
export const sameContent = (a: NoteContent, b: NoteContent) => stableText(a.doc) === stableText(b.doc);

const stableText = (value: unknown): string =>
  JSON.stringify(value, (_, part: unknown) =>
    part && typeof part === "object" && !Array.isArray(part)
      ? Object.fromEntries(Object.entries(part).sort(([a], [b]) => (a < b ? -1 : 1)))
      : part,
  );

/** Os dois textos inteiros, com o que já estava salvo primeiro. */
export function joinDocuments(saved: NoteNode, mine: NoteNode): NoteNode {
  const divider: NoteNode = {
    type: "paragraph",
    content: [{ type: "text", text: "Texto desta aba ou aparelho:", marks: [{ type: "bold" }] }],
  };
  return { type: "doc", content: [...(saved.content ?? []), divider, ...(mine.content ?? [])] };
}

export type NoteStart = {
  content: NoteContent;
  baseVersion: number | null;
  /** O texto veio da cópia deste aparelho, e falta mandá-lo. */
  isRestored: boolean;
  /** A cópia que está no aparelho agora, mesmo quando não traz novidade. */
  sealedCopy: string | null;
};

/** Com que texto o editor abre: o salvo ou o que ficou neste aparelho. */
export function startOf(
  saved: (StoredNote & { content: NoteContent }) | null,
  copy: OpenedNoteCopy | null,
): NoteStart {
  const baseVersion = saved?.version ?? null;
  const sealedCopy = copy?.sealed ?? null;
  if (!copy || (saved && sameContent(saved.content, copy.content))) {
    return { content: saved?.content ?? { doc: EMPTY_DOCUMENT }, baseVersion, isRestored: false, sealedCopy };
  }
  // Quem gravou por último foi esta mesma escrita, mas a resposta não chegou.
  const isOwnLine = !!copy.content.writer && copy.content.writer === saved?.content.writer;
  return {
    content: copy.content,
    // Versão antiga: a gravação vai ser recusada, e a pessoa junta os dois textos.
    baseVersion: isOwnLine ? baseVersion : copy.baseVersion,
    isRestored: true,
    sealedCopy,
  };
}
