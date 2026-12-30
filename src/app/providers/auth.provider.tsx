import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import type { User, Session } from "@supabase/supabase-js";
import { DEMO_OWNER_ID } from "@/features/demo/demo.store";
import { exitDemo, isDemo } from "@/shared/demo/demo-mode";
import { forgetSession, supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createAccountGuard } from "./account-guard";

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Sem internet e com o login vencido, o Supabase insiste por quase meio minuto e
 * deixa a sessão neste navegador. Passado este tempo, ela é apagada só aqui.
 */
const SIGN_OUT_LIMIT_MS = 5_000;

function SupabaseAuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const canUse = createAccountGuard(() => window.location.replace("/login"));

    const applySession = (session: Session | null) => {
      if (!canUse(session?.user.id ?? null)) {
        // A página está recarregando: some com o que é da conta anterior já.
        setIsInitializing(true);
        return;
      }
      setSession(session);
      setUser(session?.user ?? null);
      setIsInitializing(false);
    };

    // 1. Recuperar sessão atual ao iniciar
    supabase.auth.getSession().then(({ data: { session } }) => applySession(session));

    // 2. Observar mudanças de estado de autenticação (login, logout, refresh)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => applySession(session));

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    // Antes de falar com o servidor: sem internet, o cofre tranca do mesmo jeito.
    vault.lock();
    const isDone = await Promise.race([
      supabase.auth.signOut().then(({ error }) => !error),
      new Promise<boolean>((resolve) => setTimeout(resolve, SIGN_OUT_LIMIT_MS, false)),
    ]);
    if (!isDone) {
      forgetSession();
      window.location.replace("/login");
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        isAuthenticated: Boolean(user),
        isInitializing,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

const DEMO_AUTH: AuthContextValue = {
  user: {
    id: DEMO_OWNER_ID,
    aud: "authenticated",
    app_metadata: {},
    user_metadata: { name: "Visitante" },
    created_at: "2026-01-01T00:00:00Z",
  },
  session: null,
  isAuthenticated: true,
  isInitializing: false,
  signOut: async () => exitDemo(),
};

/** Na demonstração ninguém faz login, e o Supabase não é consultado. */
function DemoAuthProvider({ children }: PropsWithChildren) {
  return <AuthContext.Provider value={DEMO_AUTH}>{children}</AuthContext.Provider>;
}

export const AuthProvider = isDemo ? DemoAuthProvider : SupabaseAuthProvider;

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
