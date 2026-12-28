import { describe, expect, it } from "vitest";
import { parseCustomerTab } from "./customer-tabs";

describe("parseCustomerTab", () => {
  it.each([null, "", "xyz"])("abre em pagamentos quando o endereço traz %o", (value) => {
    expect(parseCustomerTab(value)).toBe("pagamentos");
  });

  it("abre o cadastro quando o endereço pede", () => {
    expect(parseCustomerTab("cadastro")).toBe("cadastro");
  });
});
