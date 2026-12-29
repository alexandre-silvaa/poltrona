import type { PropsWithChildren } from "react";
import { Toaster } from "sonner";

import { AuthProvider } from "./auth.provider";
import { QueryProvider } from "./query.provider";
import { ThemeProvider, useTheme } from "./theme.provider";
import { VaultLock } from "@/features/vault/components/vault-lock";
import { GlobalLoadingIndicator } from "@/shared/components/global-loading-indicator/global-loading-indicator";
import { TooltipProvider } from "@/shared/components/ui/tooltip";

/** Avisos no mesmo tema e na mesma fonte do resto da tela. */
function AppToaster() {
  const { theme } = useTheme();
  return (
    <Toaster richColors position="top-right" theme={theme} style={{ fontFamily: "inherit" }} />
  );
}

export function AppProvider({ children }: PropsWithChildren) {
  return (
    <ThemeProvider>
      <QueryProvider>
        <AuthProvider>
          <TooltipProvider>
            <GlobalLoadingIndicator />
            <VaultLock />
            {children}

            <AppToaster />
          </TooltipProvider>
        </AuthProvider>
      </QueryProvider>
    </ThemeProvider>
  );
}
