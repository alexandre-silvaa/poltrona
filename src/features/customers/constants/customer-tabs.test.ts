import { describe, expect, it } from "vitest";
import { parseCustomerTab } from "./customer-tabs";

describe("parseCustomerTab", () => {
  it.each([null, "", "xyz"])("abre em pagamentos quando o endereço traz %o", (value) => {
    expect(parseCustomerTab(value)).toBe("pagamentos");
  });

  it.each(["sessoes", "cadastro"])("abre a aba que o endereço pede: %s", (value) => {
    expect(parseCustomerTab(value)).toBe(value);
  });
});
