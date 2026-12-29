import { createClient } from "@supabase/supabase-js";
import { config } from "@/shared/config/config";
import type { Database } from "@/shared/@types/database.types";
import { isDemo } from "@/shared/demo/demo-mode";

export const supabase = createClient<Database>(
  config.supabaseUrl,
  config.supabasePublishableKey,
  // Na demonstração, um login guardado neste navegador não pode ser lido nem renovado.
  isDemo
    ? { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
    : undefined,
);
