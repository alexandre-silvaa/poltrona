import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type Rule = { source: string; headers: { key: string; value: string }[] };

const { headers, rewrites } = JSON.parse(
  readFileSync(path.resolve(import.meta.dirname, "../../vercel.json"), "utf8"),
) as { headers: Rule[]; rewrites: { source: string }[] };

/** Valores que a hospedagem manda em um endereço. As regras usam só grupos de expressão regular. */
const valuesOf = (url: string, key: string) =>
  headers
    .filter(({ source }) => new RegExp(`^${source}$`).test(url))
    .flatMap((rule) => rule.headers.filter((header) => header.key === key).map(({ value }) => value));

const WORKER = "/assets/argon2.worker-B1x_9-aZ.js";
const PAGES = ["/", "/login", "/customers/123", "/assets/index-B1x9.js", "/manifest.webmanifest"];

describe("endereços da hospedagem", () => {
  const opensThePage = (url: string) => rewrites.some(({ source }) => new RegExp(`^${source}$`).test(url));

  it("toda tela abre pelo endereço, e arquivo de uma versão antiga responde que não existe", () => {
    for (const url of ["/", "/login", "/customers/123/sessions/456"]) expect(opensThePage(url)).toBe(true);
    expect(opensThePage("/assets/session-note.page-Bm6N5Llj.js")).toBe(false);
  });
});

describe("cabeçalhos da hospedagem", () => {
  it("o worker que recebe a frase não consegue enviar nada a lugar nenhum", () => {
    // A política escrita na página não vale para o worker: ele segue só o próprio cabeçalho.
    const [policy, ...others] = valuesOf(WORKER, "Content-Security-Policy");
    expect(others).toEqual([]);
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(policy).not.toMatch(/connect-src|\*|unsafe-inline|'unsafe-eval'/);
  });

  it.each([...PAGES, WORKER])("%s não abre dentro de outro site", (url) => {
    const policies = valuesOf(url, "Content-Security-Policy");
    expect(policies).toHaveLength(1);
    expect(policies[0]).toContain("frame-ancestors 'none'");
    expect(valuesOf(url, "X-Content-Type-Options")).toEqual(["nosniff"]);
    expect(valuesOf(url, "Referrer-Policy")).toEqual(["no-referrer"]);
    // Uma página que abra ou seja aberta por outro site não alcança esta aba.
    expect(valuesOf(url, "Cross-Origin-Opener-Policy")).toEqual(["same-origin"]);
  });
});
