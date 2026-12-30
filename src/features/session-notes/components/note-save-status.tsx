import type { ReactNode } from "react";
import { format, parseISO } from "date-fns";
import { Button } from "@/shared/components/ui/button";
import type { AutosaveState } from "../lib/note-autosave";

/** Discreto: muda a cada poucos segundos. O que pede atenção vai em `NoteSaveProblem`. */
export function NoteSaveStatus({ state, unsentText }: { state: AutosaveState; unsentText: string }) {
  return <p className="min-h-6 text-muted-foreground tabular-nums">{describe(state, unsentText)}</p>;
}

function describe(state: AutosaveState, unsentText: string): string {
  switch (state.kind) {
    case "idle":
      return "O texto é salvo sozinho.";
    case "saving":
      return "Salvando…";
    case "saved":
      return `Salvo às ${format(parseISO(state.at), "HH:mm")}.`;
    case "unsent":
      return unsentText;
    case "failed":
    case "changed":
      return "Não salvo.";
  }
}

interface NoteSaveProblemProps {
  state: AutosaveState;
  isJoining: boolean;
  onJoin: () => void;
  onRetry: () => void;
}

export function NoteSaveProblem({ state, isJoining, onJoin, onRetry }: NoteSaveProblemProps) {
  if (state.kind === "changed") {
    return (
      <Problem
        action={
          <Button loading={isJoining} onClick={onJoin}>
            Juntar os dois textos
          </Button>
        }
      >
        Este texto mudou em outra aba ou aparelho. Nada foi perdido: junte os dois textos para
        continuar.
      </Problem>
    );
  }
  if (state.kind === "failed") {
    return (
      <Problem
        action={
          <Button variant="outline" className="bg-card text-foreground" onClick={onRetry}>
            Tentar agora
          </Button>
        }
      >
        {state.hasNoCopy
          ? "Não foi possível salvar, nem guardar neste aparelho. Não feche esta página."
          : "Não foi possível salvar. O texto está guardado neste aparelho e vai sozinho quando a conexão voltar."}
      </Problem>
    );
  }
  return null;
}

function Problem({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-highlight px-5 py-4 text-base text-highlight-foreground sm:px-6"
    >
      <p className="max-w-[60ch] flex-1 basis-60">{children}</p>
      {action}
    </div>
  );
}
