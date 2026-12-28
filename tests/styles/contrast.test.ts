import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(import.meta.dirname, "../../src/shared/styles/index.css"), "utf8");

/** Tokens de cor declarados dentro de um seletor. */
function readTokens(selector: string) {
  const start = css.indexOf(`\n${selector} {`);
  const block = css.slice(start, css.indexOf("\n}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)].map(([, name, value]) => [name, value]),
  );
}

/** Luminância relativa, como define a WCAG. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((position) => {
    const channel = parseInt(hex.slice(position, position + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const TEXT = ["foreground", "muted-foreground", "primary", "success", "warning", "danger"];
const TEXT_PAIRS = [
  ...TEXT.flatMap((text) => [
    [text, "background"],
    [text, "card"],
  ]),
  ["primary-foreground", "primary"],
  ["muted-foreground", "muted"],
  ["accent-foreground", "accent"],
  ["highlight-foreground", "highlight"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-accent-foreground", "sidebar-accent"],
];

describe.each([
  ["claro", ":root"],
  ["escuro", ".dark"],
])("tema %s", (_, selector) => {
  const tokens = readTokens(selector);

  it.each(TEXT_PAIRS)("texto %s sobre %s é legível", (text, surface) => {
    expect(contrast(tokens[text], tokens[surface])).toBeGreaterThanOrEqual(4.5);
  });

  it("a borda dos campos aparece", () => {
    expect(contrast(tokens.input, tokens.card)).toBeGreaterThanOrEqual(3);
  });
});
