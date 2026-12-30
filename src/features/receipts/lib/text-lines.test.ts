import { describe, expect, it } from "vitest";
import { layOut } from "./text-lines";

/** Cada letra mede 1, e a em negrito, 2. */
const measure = (text: string, bold: boolean) => text.length * (bold ? 2 : 1);
const textOf = (line: ReturnType<typeof layOut>[number]) =>
  line.map((word) => word.pieces.map(({ text }) => text).join("")).join(" ");

describe("linhas do PDF", () => {
  it("quebra entre palavras e estica até a margem, menos a última linha", () => {
    const lines = layOut([{ text: "um dois tres quatro" }], 10, measure);
    expect(lines.map(textOf)).toEqual(["um dois", "tres", "quatro"]);
    const [first, second] = lines[0]!;
    expect(first!.x).toBe(0);
    expect(second!.x + 4).toBe(10);
    expect(lines.at(-1)![0]!.x).toBe(0);
  });

  it("mantém a vírgula junto da palavra em negrito", () => {
    const lines = layOut([{ text: "Eu, " }, { text: "Ana", bold: true }, { text: ", aqui" }], 100, measure);
    expect(textOf(lines[0]!)).toBe("Eu, Ana, aqui");
    expect(lines[0]![1]!.pieces).toEqual([
      { text: "Ana", bold: true, x: 0 },
      { text: ",", bold: false, x: 6 },
    ]);
  });

  it("parte a palavra maior que a linha, sem sair da página", () => {
    const lines = layOut([{ text: "abcdefghijkl" }], 5, measure);
    expect(lines.map(textOf)).toEqual(["abcde", "fghij", "kl"]);
  });
});
