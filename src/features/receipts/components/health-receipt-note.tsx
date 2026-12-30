import { Copy } from "lucide-react";
import { toast } from "sonner";
import type { Customer } from "@/features/customers/types/customer.types";
import { Button } from "@/shared/components/ui/button";
import { formatCurrency } from "@/shared/utils/currency";
import { formatDocument } from "@/shared/utils/document";
import { payerOf } from "../lib/receipt";

interface HealthReceiptNoteProps {
  customer: Customer;
  amount: number;
  paidOn: string;
}

/**
 * Desde janeiro de 2025, quem atende com CRP e recebe como pessoa física emite
 * pelo Receita Saúde. A Poltrona só copia os dados que ele pede.
 */
export function HealthReceiptNote({ customer, amount, paidOn }: HealthReceiptNoteProps) {
  const copy = async () => {
    const cpfOf = (cpf: string | null | undefined) => (cpf ? formatDocument(cpf) : "não cadastrado");
    const lines = [
      `CPF de quem pagou: ${cpfOf(payerOf(customer, paidOn)?.cpf)}`,
      `CPF de quem foi atendido: ${cpfOf(customer.cpf)}`,
      `Valor: ${formatCurrency(amount)}`,
      `Data do pagamento: ${paidOn.split("-").reverse().join("/")}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      toast.success("Dados copiados.");
    } catch {
      toast.error("O navegador não deixou copiar.");
    }
  };

  return (
    <div className="space-y-3 rounded-md border border-border p-4 text-base">
      <p>
        Psicologia com CRP ativo e recebimento no CPF: a Receita Federal exige o recibo pelo Receita Saúde.
        Este aqui não o substitui.
      </p>
      <Button type="button" variant="outline" onClick={copy}>
        <Copy className="size-4" />
        Copiar dados para o Receita Saúde
      </Button>
    </div>
  );
}
