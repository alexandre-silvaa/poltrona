import { useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowLeft, RotateCw, UserX } from "lucide-react";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent } from "@/shared/components/ui/card";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { cn } from "@/shared/lib/utils";
import { ageOn, isMinorOn } from "@/shared/utils/age";
import { countOf } from "@/shared/utils/count-of";
import { formatFullDay } from "@/shared/utils/date";
import { formatDocument } from "@/shared/utils/document";
import { CustomerAnamnesisCard } from "@/features/anamnesis/components/customer-anamnesis-card";
import { CustomerPaymentsCard } from "@/features/payments/components/customer-payments-card";
import { todayISODate } from "@/features/payments/constants/payment.labels";
import { CustomerScheduleTab } from "@/features/schedule/components/customer-schedule-tab";
import { CustomerNotesTab } from "@/features/session-notes/components/customer-notes-tab";
import { CustomerAvatar } from "../components/customer-avatar";
import { CustomerFormDialog } from "../components/customer-form-dialog";
import { CustomerStatusBadge } from "../components/customer-status-badge";
import {
  BILLING_TYPE_LABELS,
  describeBillingPlan,
  summarizeBillingPlan,
} from "../constants/billing-plan.labels";
import { CUSTOMER_TABS, parseCustomerTab } from "../constants/customer-tabs";
import { useCustomer, useSetCustomerActive } from "../hooks/use-customer";
import type { CustomerWithBillingPlan } from "../types/customer.types";

function isNotFoundError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "PGRST116"
  );
}

function formatDate(value: string, pattern = "dd 'de' MMM 'de' yyyy") {
  return format(parseISO(value), pattern, { locale: ptBR });
}

export function CustomerDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: customer, isLoading, error, refetch } = useCustomer(id);

  if (isLoading) {
    return <DetailsSkeleton />;
  }

  if (error || !customer) {
    const notFound = isNotFoundError(error);
    return (
      <div className="space-y-4">
        <BackLink />
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <UserX className="size-8 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              {notFound
                ? "Paciente não encontrado."
                : "Não foi possível carregar o paciente."}
            </p>
            {!notFound && (
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                <RotateCw className="size-3.5" />
                Tentar novamente
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return <CustomerDetails customer={customer} />;
}

function CustomerDetails({ customer }: { customer: CustomerWithBillingPlan }) {
  const [searchParams] = useSearchParams();
  const [isEditOpen, setIsEditOpen] = useState(false);
  const activeTab = parseCustomerTab(searchParams.get("aba"));
  const openEdit = () => setIsEditOpen(true);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <BackLink />
        <div className="flex min-w-0 items-center gap-3">
          <CustomerAvatar name={customer.name} className="size-12 text-sm" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere">
                {customer.name}
              </h1>
              <CustomerStatusBadge isActive={customer.is_active} />
            </div>
            <p className="text-muted-foreground">
              Paciente desde {formatDate(customer.created_at)}
            </p>
          </div>
        </div>
      </div>

      {customer.unreadable && (
        <p role="alert" className="max-w-[70ch] rounded-md border border-danger/40 p-4 text-base">
          O conteúdo deste registro não abre com a chave do seu cofre. Ele pode ter sido alterado
          fora da Poltrona. A edição está bloqueada para não apagar o que está guardado.
        </p>
      )}

      <nav aria-label="Partes do paciente" className="flex justify-between gap-x-2 border-b border-border sm:justify-start sm:gap-x-6">
        {CUSTOMER_TABS.map(({ value, label }) => {
          const isActive = value === activeTab;
          return (
            <Link
              key={value}
              to={{ search: `?aba=${value}` }}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "-mb-px flex min-h-11 items-center rounded-t-sm border-b-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                isActive
                  ? "border-primary font-semibold text-foreground"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
              )}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      {activeTab === "pagamentos" && <PaymentsTab customer={customer} onEdit={openEdit} />}
      {activeTab === "sessoes" && (
        <CustomerScheduleTab customerId={customer.id} canCreate={customer.is_active} />
      )}
      {activeTab === "evolucoes" && (
        <CustomerNotesTab customerId={customer.id} canCreate={customer.is_active} />
      )}
      {activeTab === "cadastro" && (
        <div className="space-y-6">
          <RegistrationTab customer={customer} onEdit={openEdit} />
          <CustomerAnamnesisCard customerId={customer.id} />
        </div>
      )}

      <CustomerFormDialog
        open={isEditOpen && !customer.unreadable}
        onOpenChange={setIsEditOpen}
        customer={customer}
      />
    </div>
  );
}

interface TabProps {
  customer: CustomerWithBillingPlan;
  onEdit: () => void;
}

function PaymentsTab({ customer, onEdit }: TabProps) {
  const plan = customer.billingPlan;

  return (
    <div className="space-y-6">
      <p className="text-base">
        {plan ? summarizeBillingPlan(plan) : <NoPlan onEdit={onEdit} />}
      </p>

      <CustomerPaymentsCard
        customerId={customer.id}
        canCreate={customer.is_active}
        billingPlanId={plan && plan.type !== "SINGLE" ? plan.id : null}
      />
    </div>
  );
}

function RegistrationTab({ customer, onEdit }: TabProps) {
  const setActive = useSetCustomerActive(customer.id);
  const [isInactivating, setIsInactivating] = useState(false);
  const plan = customer.billingPlan;

  return (
    <Card className="gap-0 py-0">
      <PersonalData customer={customer} />

      <Section title="Contato">
        <dl className="grid gap-4 sm:grid-cols-2">
          <InfoItem label="E-mail">
            {customer.email ? (
              <ContactLink href={`mailto:${customer.email}`}>{customer.email}</ContactLink>
            ) : (
              <NotInformed />
            )}
          </InfoItem>
          <InfoItem label="Telefone">
            {customer.phone ? (
              <ContactLink href={`tel:${customer.phone.replace(/[^\d+]/g, "")}`}>
                {customer.phone}
              </ContactLink>
            ) : (
              <NotInformed />
            )}
          </InfoItem>
        </dl>
      </Section>

      <Section title="Plano de cobrança">
        {plan ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            <InfoItem label="Modalidade">{BILLING_TYPE_LABELS[plan.type] ?? plan.type}</InfoItem>
            <InfoItem label="Valor">{describeBillingPlan(plan)}</InfoItem>
            <InfoItem label="Início">{formatDate(plan.start_date)}</InfoItem>
          </dl>
        ) : (
          <p className="text-base">
            <NoPlan onEdit={onEdit} />
          </p>
        )}
      </Section>

      <Section title="Observações">
        {customer.notes ? (
          <p className="max-w-[70ch] font-serif text-base leading-relaxed whitespace-pre-wrap">
            {customer.notes}
          </p>
        ) : (
          <p className="text-base text-muted-foreground">Sem observações.</p>
        )}
      </Section>

      <div className="flex flex-wrap gap-2 px-5 py-4 sm:px-6">
        <Button disabled={customer.unreadable} onClick={onEdit}>
          Editar cadastro
        </Button>
        <Button
          variant="outline"
          loading={setActive.isPending}
          onClick={() => (customer.is_active ? setIsInactivating(true) : setActive.mutate(true))}
        >
          {customer.is_active ? "Inativar paciente" : "Reativar paciente"}
        </Button>
        <ConfirmDialog
          open={isInactivating}
          title={`Inativar ${customer.name}?`}
          confirmLabel="Inativar paciente"
          isPending={setActive.isPending}
          onConfirm={() => setActive.mutate(false, { onSuccess: () => setIsInactivating(false) })}
          onClose={() => setIsInactivating(false)}
        >
          O horário fixo na agenda termina hoje. O histórico fica guardado, e dá para reativar depois,
          mas o horário precisa ser criado de novo.
        </ConfirmDialog>
      </div>
    </Card>
  );
}

function PersonalData({ customer: { birthDate, cpf, guardian } }: { customer: CustomerWithBillingPlan }) {
  const today = todayISODate();
  const showsGuardian = !!guardian || (!!birthDate && isMinorOn(birthDate, today));

  return (
    <Section title="Dados pessoais">
      <dl className="grid gap-4 sm:grid-cols-2">
        <InfoItem label="Nascimento">
          {birthDate ? (
            `${formatFullDay(parseISO(birthDate))} (${countOf(ageOn(birthDate, today), "ano", "anos")})`
          ) : (
            <NotInformed />
          )}
        </InfoItem>
        <InfoItem label="CPF">{cpf ? formatDocument(cpf) : <NotInformed />}</InfoItem>
        {showsGuardian && (
          <>
            <InfoItem label="Responsável">{guardian?.name ?? <NotInformed />}</InfoItem>
            <InfoItem label="CPF do responsável">
              {guardian?.cpf ? formatDocument(guardian.cpf) : <NotInformed />}
            </InfoItem>
          </>
        )}
      </dl>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-border px-5 py-5 sm:px-6">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function NoPlan({ onEdit }: { onEdit: () => void }) {
  return (
    <>
      Nenhum plano de cobrança.{" "}
      <button
        type="button"
        className="font-semibold text-primary underline underline-offset-4 hover:no-underline"
        onClick={onEdit}
      >
        Definir plano
      </button>
    </>
  );
}

function NotInformed() {
  return <span className="font-normal text-muted-foreground">Não informado</span>;
}

function ContactLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      className="underline decoration-border underline-offset-4 wrap-anywhere hover:decoration-current"
    >
      {children}
    </a>
  );
}

function BackLink() {
  return (
    <Link
      to="/customers"
      className="inline-flex min-h-11 items-center gap-1.5 text-muted-foreground hover:text-foreground md:min-h-0"
    >
      <ArrowLeft className="size-4" />
      Pacientes
    </Link>
  );
}

function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-base font-medium">{children}</dd>
    </div>
  );
}

function DetailsSkeleton() {
  return (
    <div className="space-y-6" aria-label="Carregando paciente">
      <Skeleton className="h-4 w-24" />
      <div className="flex items-center gap-3">
        <Skeleton className="size-12 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-40 lg:col-span-2" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}
