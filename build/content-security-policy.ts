import type { Plugin } from "vite";

/** Endereços do Supabase que a página pode chamar: HTTP e o WebSocket equivalente. */
function supabaseOrigins(url?: string): string[] {
  if (!url || !URL.canParse(url)) return [];

  const { protocol, host } = new URL(url);
  if (!["https:", "http:"].includes(protocol) || !host || host.includes("*")) return [];

  return [`${protocol}//${host}`, `${protocol.replace("http", "ws")}//${host}`];
}

/**
 * O que a página pode carregar e para onde pode enviar dados.
 *
 * Se um código estranho entrar por uma dependência, ele não consegue mandar
 * nada para outro endereço. Sem um endereço válido do Supabase, como no CI,
 * a página só fala com o próprio site.
 */
export function contentSecurityPolicy(supabaseUrl?: string): string {
  return [
    "default-src 'none'",
    "script-src 'self'",
    // Avisos e menus escrevem o próprio estilo na página.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "worker-src 'self'",
    ["connect-src 'self'", ...supabaseOrigins(supabaseUrl)].join(" "),
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

/** Escreve a política na página gerada, para valer em qualquer hospedagem. */
export function contentSecurityPolicyPlugin(supabaseUrl?: string): Plugin {
  return {
    name: "content-security-policy",
    // Em desenvolvimento, o Vite precisa escrever scripts na página.
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: {
          "http-equiv": "Content-Security-Policy",
          content: contentSecurityPolicy(supabaseUrl),
        },
        injectTo: "head-prepend",
      },
    ],
  };
}
