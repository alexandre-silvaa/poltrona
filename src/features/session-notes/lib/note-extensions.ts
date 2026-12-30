import { getSchema } from "@tiptap/react";
import { StarterKit } from "@tiptap/starter-kit";
import type { NoteNode } from "../types/session-note.types";

/**
 * O que o editor aceita, também ao colar. Ao somar algo aqui, some também em
 * `note-text.tsx`, que é a leitura. Só a tela de escrever importa este arquivo.
 */
export const NOTE_EXTENSIONS = [
  StarterKit.configure({
    heading: { levels: [2] },
    code: false,
    codeBlock: false,
    horizontalRule: false,
    link: false,
    strike: false,
    underline: false,
    // Somaria um parágrafo ao abrir, e a evolução pareceria mudada.
    trailingNode: false,
  }),
];

const schema = getSchema(NOTE_EXTENSIONS);

/** Falso se há algo que esta versão não conhece: o editor apagaria esse pedaço em silêncio. */
export function isKnownDocument(doc: NoteNode): boolean {
  try {
    schema.nodeFromJSON(doc).check();
    return true;
  } catch {
    return false;
  }
}
