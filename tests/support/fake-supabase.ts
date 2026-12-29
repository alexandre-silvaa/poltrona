import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/shared/@types/database.types";
import { generateDataKey, importDataKey } from "@/shared/vault/crypto/sealed-record";
import { createVaultSession } from "@/shared/vault/vault-session";

export const OWNER = "00000000-0000-4000-8000-00000000000a";

export type RecordedRequest = { method: string; path: string; params: URLSearchParams; body: unknown };
type Reply = { rows: unknown; count?: number; status?: number };

/**
 * Cliente de verdade falando com um servidor falso: guarda cada pedido, para
 * conferir o que sairia do navegador, e responde o que o teste mandar.
 */
export function createFakeSupabase(reply: (request: RecordedRequest) => Reply | Promise<Reply>) {
  const requests: RecordedRequest[] = [];
  const client = createClient<Database>("https://exemplo.supabase.co", "chave-de-teste", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(input instanceof Request ? input.url : input);
        const request = {
          method: init?.method ?? "GET",
          path: url.pathname.replace("/rest/v1", ""),
          params: url.searchParams,
          body: init?.body ? JSON.parse(String(init.body)) : null,
        };
        requests.push(request);
        const { rows, count = Array.isArray(rows) ? rows.length : 1, status = 200 } = await reply(request);
        return new Response(JSON.stringify(rows), {
          status,
          headers: { "content-type": "application/json", "content-range": `0-0/${count}` },
        });
      },
    },
  });
  /** Tudo o que saiu do navegador, em um texto só. */
  const sent = () => decodeURIComponent(requests.map((r) => `${r.path}?${r.params} ${JSON.stringify(r.body)}`).join("\n"));
  return { client, requests, sent };
}

export async function createOpenVault(ownerId = OWNER) {
  const vault = createVaultSession();
  vault.open(await importDataKey(generateDataKey()), ownerId);
  return vault;
}
