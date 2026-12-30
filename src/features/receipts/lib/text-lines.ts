import type { Run } from "./receipt";

type Piece = { text: string; bold: boolean };
/** `x` da palavra conta da margem; o do pedaço, do começo da palavra. */
export type PlacedWord = { x: number; width: number; pieces: (Piece & { x: number })[] };
type Measure = (text: string, bold: boolean) => number;

/** Só o espaço comum separa palavras: "R$ 190,00" tem um espaço que não quebra. */
function wordsOf(runs: Run[]): Piece[][] {
  const words: Piece[][] = [[]];
  for (const { text, bold = false } of runs) {
    text.split(/[ \t\r\n]+/).forEach((part, index) => {
      if (index > 0) words.push([]);
      if (part) words.at(-1)!.push({ text: part, bold });
    });
  }
  return words.filter((word) => word.length > 0);
}

/** Uma palavra maior que a linha é partida, para não sair da página. */
function splitLong(word: Piece[], width: number, measure: Measure): Piece[][] {
  const total = word.reduce((sum, { text, bold }) => sum + measure(text, bold), 0);
  if (total <= width) return [word];
  const parts: Piece[][] = [[]];
  let used = 0;
  for (const { text, bold } of word) {
    for (const char of text) {
      const size = measure(char, bold);
      if (used + size > width && used > 0) {
        parts.push([]);
        used = 0;
      }
      used += size;
      const last = parts.at(-1)!.at(-1);
      if (last?.bold === bold) last.text += char;
      else parts.at(-1)!.push({ text: char, bold });
    }
  }
  return parts;
}

/** Quebra o texto em linhas e distribui as palavras até a margem direita. */
export function layOut(runs: Run[], width: number, measure: Measure): PlacedWord[][] {
  const space = measure(" ", false);
  const lines: PlacedWord[][] = [];
  let line: PlacedWord[] = [];
  let used = 0;

  for (const word of wordsOf(runs).flatMap((word) => splitLong(word, width, measure))) {
    let size = 0;
    const pieces = word.map((piece) => {
      const placed = { ...piece, x: size };
      size += measure(piece.text, piece.bold);
      return placed;
    });
    if (line.length > 0 && used + space + size > width) {
      lines.push(line);
      line = [];
      used = 0;
    }
    const x = line.length > 0 ? used + space : 0;
    line.push({ x, width: size, pieces });
    used = x + size;
  }
  if (line.length > 0) lines.push(line);

  return lines.map((words, index) => {
    if (index === lines.length - 1 || words.length === 1) return words;
    const last = words.at(-1)!;
    const gap = (width - last.x - last.width) / (words.length - 1);
    return words.map((word, position) => ({ ...word, x: word.x + gap * position }));
  });
}
