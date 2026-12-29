import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { forgetOpenedData, vaultKeys } from "./forget-opened-data";

describe("forgetOpenedData", () => {
  it("apaga consultas e formulários enviados, mas lembra que o cofre existe", async () => {
    const client = new QueryClient();
    client.setQueryData(["customers", "list"], [{ name: "Marina" }]);
    client.setQueryData(["payments"], []);
    client.setQueryData(vaultKeys.exists, false); // como estava antes de criar o cofre
    await client
      .getMutationCache()
      .build(client, { mutationFn: async (data: { name: string }) => data })
      .execute({ name: "Marina" });

    forgetOpenedData(client);

    expect(client.getQueryCache().getAll().map((query) => query.queryKey)).toEqual([vaultKeys.exists]);
    expect(client.getQueryData(vaultKeys.exists)).toBe(true);
    expect(client.getMutationCache().getAll()).toEqual([]);
  });
});
