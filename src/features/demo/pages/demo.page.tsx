import { useEffect } from "react";
import { enterDemo } from "@/shared/demo/demo-mode";

/** Endereço público da demonstração. Vale só para esta aba, mesmo com alguém logado. */
export function DemoPage() {
  useEffect(() => enterDemo(), []);

  return (
    <p className="flex min-h-dvh items-center justify-center p-4 text-muted-foreground">
      Abrindo a demonstração…
    </p>
  );
}
