import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { CreditCard, RotateCw } from "lucide-react";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";
import { Button } from "@/shared/components/ui/button";
import { ReceiptDialog } from "@/features/receipts/components/receipt-dialog";
import { Skeleton } from "@/shared/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/components/ui/table";
import { cn } from "@/shared/lib/utils";
import { formatCurrency } from "@/shared/utils/currency";
import { formatShortDay } from "@/shared/utils/date";
import { PAYMENT_METHOD_LABELS } from "../constants/payment.labels";
import { useCancelPayment, useReopenPayment } from "../hooks/use-payment-actions";
import { MarkAsPaidDialog } from "./mark-as-paid-dialog";
import { PaymentFormDialog } from "./payment-form-dialog";
import { PaymentRowActions, type PaymentAction } from "./payment-row-actions";
import { PaymentStatusBadge } from "./payment-status-badge";
import type { Payment } from "../types/payment.types";

interface PaymentsListProps {
  payments: Payment[];
  isLoading: boolean;
  isFetching?: boolean;
  error: unknown;
  onRetry: () => void;
  emptyMessage: string;
  emptyAction?: ReactNode;
  /** Esconde a coluna de paciente (ex.: histórico na página do paciente). */
  showCustomer?: boolean;
  /** Lista curta de cobranças em aberto, com o botão de registrar em cada linha. */
  compact?: boolean;
}

function formatDate(value: string) {
  return format(parseISO(value), "dd/MM/yyyy");
}

export function PaymentsList({
  payments,
  isLoading,
  isFetching,
  error,
  onRetry,
  emptyMessage,
  emptyAction,
  showCustomer = true,
  compact = false,
}: PaymentsListProps) {
  const [editing, setEditing] = useState<Payment | null>(null);
  const [paying, setPaying] = useState<Payment | null>(null);
  const [canceling, setCanceling] = useState<Payment | null>(null);
  const [reopening, setReopening] = useState<Payment | null>(null);
  const [receiving, setReceiving] = useState<Payment | null>(null);
  const cancelPayment = useCancelPayment();
  const reopenPayment = useReopenPayment();

  const handleAction = (action: PaymentAction, payment: Payment) => {
    switch (action) {
      case "markAsPaid":
        return setPaying(payment);
      case "edit":
        return setEditing(payment);
      case "cancel":
        return setCanceling(payment);
      case "receipt":
        return setReceiving(payment);
      case "reopen":
        return setReopening(payment);
    }
  };

  if (isLoading) {
    return (
      <div className="divide-y divide-border" aria-label="Carregando cobranças">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="flex items-center justify-between gap-3 p-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-5 w-20" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        message="Não foi possível carregar as cobranças."
        action={
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RotateCw className="size-3.5" />
            Tentar novamente
          </Button>
        }
      />
    );
  }

  if (payments.length === 0) {
    return <EmptyState message={emptyMessage} action={emptyAction} />;
  }

  return (
    <>
      <div className={cn("transition-opacity", isFetching && "opacity-70")}>
        {compact ? (
          <ul className="divide-y divide-border">
            {payments.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 sm:px-6"
              >
                <div className="min-w-44 flex-1">
                  <CustomerLink payment={payment} className="-my-2.5 block py-2.5 text-base font-semibold" />
                  <p
                    className={cn(
                      "tabular-nums",
                      payment.displayStatus === "OVERDUE" ? "text-danger" : "text-muted-foreground",
                    )}
                  >
                    {formatCurrency(payment.amount)},{" "}
                    {payment.displayStatus === "OVERDUE" ? "venceu" : "vence"} em{" "}
                    {formatShortDay(parseISO(payment.due_date))}
                  </p>
                </div>
                <PaymentRowActions payment={payment} onAction={handleAction} alwaysShowButton />
              </li>
            ))}
          </ul>
        ) : (
          <>
            {/* Telas estreitas: lista. O menu lateral já ocupa espaço no tablet. */}
            <ul className="divide-y divide-border lg:hidden">
              {payments.map((payment) => (
                <li key={payment.id} className="flex items-start gap-3 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    {showCustomer && (
                      <CustomerLink payment={payment} className="-my-3 block truncate py-3 text-sm font-medium" />
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {formatCurrency(payment.amount)}
                      </span>
                      <PaymentStatusBadge status={payment.displayStatus} />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Vence {formatDate(payment.due_date)}
                      {payment.paid_at && ` · Pago em ${formatDate(payment.paid_at)}`}
                    </p>
                  </div>
                  <PaymentRowActions payment={payment} onAction={handleAction} />
                </li>
              ))}
            </ul>

            {/* Telas largas: tabela */}
            <div className="hidden lg:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    {showCustomer && <TableHead className="pl-4">Paciente</TableHead>}
                    <TableHead className={cn(!showCustomer && "pl-4")}>Vencimento</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Forma</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-4 text-right">
                      <span className="sr-only">Ações</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      {showCustomer && (
                        <TableCell className="pl-4">
                          <CustomerLink payment={payment} className="text-sm font-medium" />
                          {(payment.notes || payment.unreadable) && (
                            <p className="max-w-56 truncate text-xs text-muted-foreground">
                              {payment.notes ?? "Observação que não abre"}
                            </p>
                          )}
                        </TableCell>
                      )}
                      <TableCell className={cn("text-sm", !showCustomer && "pl-4")}>
                        {formatDate(payment.due_date)}
                        {payment.paid_at && (
                          <p className="text-xs text-muted-foreground">
                            Pago em {formatDate(payment.paid_at)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-sm font-semibold">
                        {formatCurrency(payment.amount)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {payment.payment_method
                          ? (PAYMENT_METHOD_LABELS[payment.payment_method] ?? payment.payment_method)
                          : "A definir"}
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={payment.displayStatus} />
                      </TableCell>
                      <TableCell className="pr-4">
                        <PaymentRowActions payment={payment} onAction={handleAction} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>

      <MarkAsPaidDialog payment={paying} onOpenChange={(open) => !open && setPaying(null)} />

      <ReceiptDialog payment={receiving} onOpenChange={(open) => !open && setReceiving(null)} />

      <PaymentFormDialog
        open={!!editing}
        payment={editing}
        onOpenChange={(open) => !open && setEditing(null)}
      />

      <ConfirmDialog
        open={!!canceling}
        title="Cancelar cobrança?"
        confirmLabel="Cancelar cobrança"
        isPending={cancelPayment.isPending}
        onConfirm={() =>
          canceling && cancelPayment.mutate(canceling.id, { onSuccess: () => setCanceling(null) })
        }
        onClose={() => setCanceling(null)}
      >
        {canceling && `${describe(canceling)} A cobrança continua no histórico e pode ser reaberta.`}
      </ConfirmDialog>

      <ConfirmDialog
        open={!!reopening}
        title="Reabrir cobrança?"
        confirmLabel="Reabrir"
        isPending={reopenPayment.isPending}
        onConfirm={() =>
          reopening && reopenPayment.mutate(reopening.id, { onSuccess: () => setReopening(null) })
        }
        onClose={() => setReopening(null)}
      >
        {reopening &&
          `${describe(reopening)} Ela volta a ficar pendente${reopening.paid_at ? ", e a data do pagamento é apagada" : ""}.`}
      </ConfirmDialog>
    </>
  );
}

const describe = ({ customer, amount, due_date }: Payment) =>
  `${customer?.name ?? "Paciente"}, ${formatCurrency(amount)}, vencimento em ${formatDate(due_date)}.`;

function CustomerLink({ payment, className }: { payment: Payment; className?: string }) {
  if (!payment.customer) {
    return <span className={cn("text-muted-foreground", className)}>Paciente removido</span>;
  }

  return (
    <Link
      to={`/customers/${payment.customer.id}`}
      className={cn("text-foreground hover:underline", className)}
    >
      {payment.customer.name}
    </Link>
  );
}

function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <CreditCard className="size-7 text-muted-foreground/50" />
      <p className="text-sm text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}
