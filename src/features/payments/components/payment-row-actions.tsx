import { Ban, CheckCircle2, Edit2, MoreHorizontal, ReceiptText, Undo2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { cn } from "@/shared/lib/utils";
import type { Payment } from "../types/payment.types";

export type PaymentAction = "markAsPaid" | "edit" | "cancel" | "reopen" | "receipt";

interface PaymentRowActionsProps {
  payment: Payment;
  onAction: (action: PaymentAction, payment: Payment) => void;
  /** Mostra o botão de registrar em qualquer largura de tela. */
  alwaysShowButton?: boolean;
}

export function PaymentRowActions({
  payment,
  onAction,
  alwaysShowButton = false,
}: PaymentRowActionsProps) {
  const isOpen =
    payment.displayStatus === "PENDING" || payment.displayStatus === "OVERDUE";

  return (
    <div className="flex items-center justify-end gap-1">
      {isOpen && (
        <Button
          variant="outline"
          size="sm"
          className={cn(!alwaysShowButton && "hidden xl:inline-flex")}
          onClick={() => onAction("markAsPaid", payment)}
        >
          Registrar pagamento
        </Button>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Ações da cobrança de ${payment.customer?.name ?? "paciente"}`}
            >
              <MoreHorizontal className="size-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="min-w-56">
          {isOpen ? (
            <>
              <DropdownMenuItem onClick={() => onAction("markAsPaid", payment)}>
                <CheckCircle2 />
                Registrar pagamento
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={payment.unreadable}
                onClick={() => onAction("edit", payment)}
              >
                <Edit2 />
                Editar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => onAction("cancel", payment)}>
                <Ban />
                Cancelar cobrança
              </DropdownMenuItem>
            </>
          ) : (
            <>
              {payment.displayStatus === "PAID" && (
                <DropdownMenuItem
                  disabled={payment.unreadable || !payment.customer}
                  onClick={() => onAction("receipt", payment)}
                >
                  <ReceiptText />
                  Emitir recibo
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => onAction("reopen", payment)}>
                <Undo2 />
                {payment.displayStatus === "PAID" ? "Desfazer pagamento" : "Reabrir cobrança"}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
