import { createClient } from "@supabase/supabase-js";
import { config } from "@/shared/config/config";
import type { Database } from "@/shared/@types/database.types";
import { isDemo } from "@/shared/demo/demo-mode";

/** Onde a sessão fica neste navegador. É o nome que o Supabase usa por padrão. */
const SESSION_KEY = `sb-${new URL(config.supabaseUrl).hostname.split(".")[0]}-auth-token`;

export const supabase = createClient<Database>(
  config.supabaseUrl,
  config.supabasePublishableKey,
  // Na demonstração, um login guardado neste navegador não pode ser lido nem renovado.
  isDemo
    ? { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
    : { auth: { storageKey: SESSION_KEY } },
);

/** Apaga a sessão deste navegador sem depender do servidor. Quem chama recarrega a página. */
export const forgetSession = () => localStorage.removeItem(SESSION_KEY);

/**
 * Login feito com o código por e-mail do cofre, separado da sessão de uso e só na
 * memória. Quem o usa sai em seguida.
 */
export const supabaseForEmailCode = createClient<Database>(
  config.supabaseUrl,
  config.supabasePublishableKey,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: "poltrona-email-code",
    },
  },
);
