import type { ReactNode } from "react";
import { Card } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { formatCurrency } from "@/shared/utils/currency";
import { formatMonth } from "@/shared/utils/date";
import { summaryShares } from "../constants/payment-summary";
import { usePaymentSummary } from "../hooks/use-payment-summary";

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

interface PaymentMonthPanelProps {
  /** Mês considerado para "Recebido". Padrão: mês atual. */
  reference?: Date;
  /** Controle ao lado do título (ex.: seletor de mês). */
  action?: ReactNode;
}

export function PaymentMonthPanel({ reference, action }: PaymentMonthPanelProps) {
  const { data, error } = usePaymentSummary(reference);
  const month = formatMonth(reference ?? new Date());

  // Erro já é notificado pelo QueryCache global; aqui só evitamos números falsos.
  // O seletor de mês continua na tela para a pessoa poder tentar outro.
  if (error) return action ?? null;

  const shares = data && summaryShares(data);
  const items = data && [
    {
      label: `Recebido em ${month}`,
      total: data.receivedTotal,
      detail: countLabel(data.receivedCount, "pagamento", "pagamentos"),
      share: shares?.received,
      bar: "bg-chart-1",
      text: "text-success",
    },
    {
      label: "A receber",
      total: data.pendingTotal,
      detail: countLabel(data.pendingCount, "cobrança", "cobranças"),
      share: shares?.pending,
      bar: "bg-chart-2",
      text: "text-foreground",
    },
    {
      label: "Em atraso",
      total: data.overdueTotal,
      detail: countLabel(data.overdueCount, "cobrança", "cobranças"),
      share: shares?.overdue,
      bar: "bg-chart-4",
      text: data.overdueTotal > 0 ? "text-danger" : "text-foreground",
    },
  ];

  return (
    <Card className="gap-4 px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight">Recebido e em aberto</h2>
        {action}
      </div>

      {!items ? (
        <div className="space-y-4" aria-label="Carregando pagamentos">
          <Skeleton className="h-4.5 w-full" />
          <Skeleton className="h-16 w-full max-w-lg" />
        </div>
      ) : !shares ? (
        <p className="text-base text-muted-foreground">
          Nada recebido em {month} e nenhuma cobrança em aberto.
        </p>
      ) : (
        <>
          <div
            role="img"
            aria-label={items
              .map(({ label, total }) => `${label}: ${formatCurrency(total)}`)
              .join("; ")}
            className="flex h-4.5 gap-0.75 overflow-hidden rounded-md"
          >
            {items.map(
              ({ label, share, bar }) =>
                !!share && (
                  <div key={label} className={cn("min-w-1", bar)} style={{ flexGrow: share }} />
                ),
            )}
          </div>

          <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-3">
            {items.map(({ label, total, detail, bar, text }) => (
              <div key={label}>
                <dt className="flex items-center gap-2 text-muted-foreground">
                  <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-sm", bar)} />
                  {label}
                </dt>
                <dd>
                  <span className={cn("block text-2xl font-bold tabular-nums", text)}>
                    {formatCurrency(total)}
                  </span>
                  <span className="text-muted-foreground">{detail}</span>
                </dd>
              </div>
            ))}
          </dl>

          <p className="text-muted-foreground">
            “A receber” e “Em atraso” somam tudo o que está em aberto, de qualquer mês.
          </p>
        </>
      )}
    </Card>
  );
}
