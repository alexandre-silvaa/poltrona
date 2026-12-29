import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

import { contentSecurityPolicyPlugin } from "./build/content-security-policy.ts";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, "VITE_SUPABASE_URL");

  return {
    plugins: [react(), tailwindcss(), contentSecurityPolicyPlugin(env.VITE_SUPABASE_URL)],

    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  };
});
