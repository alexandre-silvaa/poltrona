import { afterEach, describe, expect, it, vi } from "vitest";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { loadPart } from "./load-part";

const missing = () =>
  Promise.reject(new TypeError("Failed to fetch dynamically imported module: https://exemplo/assets/a-1.js"));
const failure = async () => loadPart(missing).catch((error: unknown) => error);

afterEach(() => vi.unstubAllGlobals());

describe("carregar uma parte do site", () => {
  it("entrega a parte que chegou", async () => {
    expect(await loadPart(async () => 7)).toBe(7);
  });

  it("explica que saiu uma versão nova, sem a mensagem do navegador", async () => {
    vi.stubGlobal("navigator", { onLine: true });
    expect(getErrorMessage(await failure())).toBe("Saiu uma versão nova da Poltrona. Recarregue a página para continuar.");
  });

  it("sem internet, não fala em versão nova", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(getErrorMessage(await failure())).toMatch(/conexão/);
  });
});
