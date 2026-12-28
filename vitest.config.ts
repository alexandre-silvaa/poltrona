import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  test: {
    include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
    // Cada teste de cobrança sobe um Postgres em memória.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
