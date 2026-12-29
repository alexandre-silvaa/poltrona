import { createPortal } from "react-dom";
import { Copy, Printer } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/app/providers/auth.provider";
import { Button } from "@/shared/components/ui/button";
import { config } from "@/shared/config/config";

/** Mostra o código e as formas de guardá-lo. Ele não volta a aparecer depois. */
export function RecoveryCode({ code }: { code: string }) {
  const { user } = useAuth();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Código copiado. Cole em um lugar seguro, fora deste aparelho.");
    } catch {
      toast.error("O navegador não deixou copiar. Imprima ou anote o código.");
    }
  };

  return (
    <div className="space-y-3">
      <ol
        aria-label="Código de recuperação"
        className="grid grid-cols-3 gap-x-4 gap-y-3 rounded-md border border-border bg-card p-5 text-lg font-semibold tabular-nums sm:grid-cols-4"
      >
        {code.split("-").map((group, index) => (
          <li key={index} className="flex items-baseline gap-2">
            <span className="w-3 text-sm font-normal text-muted-foreground">{index + 1}</span>
            <span className="tracking-wider">{group}</span>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="outline" className="h-11 flex-1 bg-card" onClick={() => window.print()}>
          <Printer />
          Imprimir
        </Button>
        <Button variant="outline" className="h-11 flex-1 bg-card" onClick={copy}>
          <Copy />
          Copiar
        </Button>
      </div>

      {createPortal(
        <section data-print-sheet>
          <h1>Código de recuperação da {config.appName}</h1>
          <p>Conta: {user?.email}</p>
          <p>Criado em {new Date().toLocaleDateString("pt-BR")}</p>
          <ol>
            {code.split("-").map((group, index) => (
              <li key={index}>{group}</li>
            ))}
          </ol>
          <p>
            Só vale depois do último passo na tela. Abre o cofre se a frase for esquecida. Quem tiver este papel e a senha da conta lê tudo.
            Guarde longe do computador e do celular.
          </p>
        </section>,
        document.body,
      )}
    </div>
  );
}
