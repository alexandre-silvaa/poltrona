import { describe, expect, it } from "vitest";
import { contentSecurityPolicy } from "../../build/content-security-policy";

const connections = (url?: string) =>
  contentSecurityPolicy(url)
    .split("; ")
    .find((rule) => rule.startsWith("connect-src"));

describe("política de conteúdo da página", () => {
  it("só envia dados para o próprio site e para o Supabase do projeto", () => {
    expect(connections("https://abc.supabase.co")).toBe(
      "connect-src 'self' https://abc.supabase.co wss://abc.supabase.co",
    );
  });

  it("usa só a origem, sem caminho nem senha", () => {
    expect(connections("https://ana:segredo@abc.supabase.co/rest/v1?x=1")).toBe(
      "connect-src 'self' https://abc.supabase.co wss://abc.supabase.co",
    );
  });

  it("aceita um Supabase local", () => {
    expect(connections("http://127.0.0.1:54321")).toBe(
      "connect-src 'self' http://127.0.0.1:54321 ws://127.0.0.1:54321",
    );
  });

  it.each([undefined, "", "isto não é url", "javascript:alert(1)", "https://*.supabase.co"])(
    "sem um endereço válido (%s), não libera nada de fora",
    (url) => {
      expect(connections(url)).toBe("connect-src 'self'");
    },
  );

  it("não libera curinga, eval nem script escrito na página", () => {
    const policy = contentSecurityPolicy("https://abc.supabase.co");

    expect(policy).not.toMatch(/\*|unsafe-eval/);
    expect(policy).toMatch(/default-src 'none'/);
    // A conta da frase roda em um worker do próprio site, com política própria.
    expect(policy).toMatch(/worker-src 'self'(;|$)/);
    expect(policy).not.toMatch(/wasm/);
    expect(policy).toMatch(/script-src 'self'(;|$)/);
  });
});
