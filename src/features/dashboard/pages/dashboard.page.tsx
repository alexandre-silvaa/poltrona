import { useState } from "react";
import { Link } from "react-router-dom";
import { format, parse } from "date-fns";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { isDemo } from "@/shared/demo/demo-mode";
import { formatLongDay } from "@/shared/utils/date";
import { BackupReminder } from "@/features/backup/components/backup-reminder";
import { useActiveCustomersCount } from "@/features/customers/hooks/use-active-customers-count";
import { GeneratePaymentsDialog } from "@/features/payments/components/generate-payments-dialog";
import { PaymentMonthPanel } from "@/features/payments/components/payment-month-panel";
import { PaymentsList } from "@/features/payments/components/payments-list";
import { useOpenPayments } from "@/features/payments/hooks/use-open-payments";
import { TodaySessionsCard } from "@/features/schedule/components/today-sessions-card";
import { NotesToWriteCard } from "@/features/session-notes/components/notes-to-write-card";

const LIST_LIMIT = 5;

export function DashboardPage() {
  // <input type="month"> → "YYYY-MM"
  const [month, setMonth] = useState(() => format(new Date(), "yyyy-MM"));
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const reference = month ? parse(month, "yyyy-MM", new Date()) : new Date();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl leading-tight font-bold tracking-tight">
            {formatLongDay(new Date())}
          </h1>
          <ActiveCustomers />
        </div>
        <Button variant="outline" className="bg-card" onClick={() => setIsGenerateOpen(true)}>
          Gerar cobranças do mês
        </Button>
      </div>

      {!isDemo && <BackupReminder />}

      <TodaySessionsCard />

      <NotesToWriteCard />

      <PaymentMonthPanel
        reference={reference}
        action={
          <div className="flex items-center gap-2">
            <Label htmlFor="dashboard-month" className="text-muted-foreground">
              Mês
            </Label>
            <Input
              id="dashboard-month"
              type="month"
              className="w-48"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
        }
      />

      <div className="grid items-start gap-6 xl:grid-cols-2">
        <OpenPaymentsCard overdue title="Em atraso" emptyMessage="Nenhuma cobrança em atraso." />
        <OpenPaymentsCard
          overdue={false}
          title="Próximos vencimentos"
          emptyMessage="Nenhuma cobrança a vencer."
        />
      </div>

      <GeneratePaymentsDialog open={isGenerateOpen} onOpenChange={setIsGenerateOpen} />
    </div>
  );
}

function ActiveCustomers() {
  const { data } = useActiveCustomersCount();

  return (
    // Altura mínima fixa: a contagem chega depois e não pode empurrar a página.
    <p className="mt-1 min-h-6 text-base text-muted-foreground">
      {data !== undefined && (
        <Link
          to="/customers"
          className="underline decoration-border underline-offset-4 hover:text-foreground hover:decoration-current"
        >
          {data} {data === 1 ? "paciente ativo" : "pacientes ativos"}
        </Link>
      )}
    </p>
  );
}

function OpenPaymentsCard({
  overdue,
  title,
  emptyMessage,
}: {
  overdue: boolean;
  title: string;
  emptyMessage: string;
}) {
  const { data, isLoading, isFetching, error, refetch } = useOpenPayments({
    overdue,
    limit: LIST_LIMIT,
  });
  const total = data?.total ?? 0;

  return (
    <Card className="gap-0 py-0">
      <h2 className="border-b border-border px-5 py-4 text-xl font-bold tracking-tight sm:px-6">
        {title}
      </h2>

      <PaymentsList
        compact
        payments={data?.data ?? []}
        isLoading={isLoading}
        isFetching={isFetching && !isLoading}
        error={error}
        onRetry={() => refetch()}
        emptyMessage={emptyMessage}
      />

      {total > LIST_LIMIT && (
        <div className="border-t border-border p-3 text-right">
          <Button variant="ghost" size="sm" nativeButton={false} render={<Link to="/payments" />}>
            Ver todas ({total})
          </Button>
        </div>
      )}
    </Card>
  );
}
