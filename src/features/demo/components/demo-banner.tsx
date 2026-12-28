import { Button } from "@/shared/components/ui/button";
import { exitDemo } from "@/shared/demo/demo-mode";

export function DemoBanner() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-highlight px-4 py-2 text-sm text-highlight-foreground lg:px-6">
      <p>
        <strong className="font-semibold">Demonstração com pacientes inventados.</strong> O que você
        mudar some ao recarregar a página.
      </p>
      <Button
        variant="outline"
        size="sm"
        className="border-highlight-foreground/40 bg-transparent text-highlight-foreground hover:bg-highlight-foreground/10 hover:text-highlight-foreground dark:bg-transparent"
        onClick={exitDemo}
      >
        Sair da demonstração
      </Button>
    </div>
  );
}
