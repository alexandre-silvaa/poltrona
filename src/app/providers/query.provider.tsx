import type { PropsWithChildren } from "react";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { PartNotLoadedError } from "@/shared/lib/load-part";
import { VaultError } from "@/shared/vault/vault-error";

interface AppMutationMeta extends Record<string, unknown> {
  /** A tela já mostra o erro perto do campo: não repetir no aviso do canto. */
  showsOwnError?: boolean;
}

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: AppMutationMeta;
  }
}

/**
 * Trancar interrompe o que estava em andamento, e isso não é um erro para mostrar.
 * Frase ou código errado já aparece no próprio campo.
 */
const isShownElsewhere = (error: unknown) =>
  error instanceof VaultError && error.code !== "vault_unreadable";

function showError(error: unknown, fallback?: string) {
  if (isShownElsewhere(error)) return;
  toast.error(
    getErrorMessage(error, fallback),
    // Recarregar tranca o cofre: quem decide a hora é a pessoa.
    error instanceof PartNotLoadedError
      ? { duration: Infinity, closeButton: true, action: { label: "Recarregar", onClick: () => location.reload() } }
      : undefined,
  );
}

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error) => {
      showError(error, "Erro ao carregar os dados.");
    },
  }),

  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (!mutation.meta?.showsOwnError) showError(error);
    },
  }),

  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function QueryProvider({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
