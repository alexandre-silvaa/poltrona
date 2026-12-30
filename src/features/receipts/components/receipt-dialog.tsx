import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { FileText, RotateCw } from "lucide-react";
import { AuthField } from "@/features/auth/components/auth-field";
import { useCustomer } from "@/features/customers/hooks/use-customer";
import type { Customer } from "@/features/customers/types/customer.types";
import { paymentKeys } from "@/features/payments/hooks/payment.keys";
import { paymentRepository } from "@/features/payments/repository/payment.repository";
import type { Payment, ReceiptNumber } from "@/features/payments/types/payment.types";
import { useProfile } from "@/features/profile/hooks/use-profile";
import type { ProfessionalProfile } from "@/features/profile/types/profile.types";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { useAppQuery } from "@/shared/hooks/use-app-query";
import { formatCurrency } from "@/shared/utils/currency";
import { isCnpj } from "@/shared/utils/document";
import { useReceiptForm } from "../hooks/use-receipt-form";
import { payerOf } from "../lib/receipt";
import { HealthReceiptNote } from "./health-receipt-note";
import { ReceiptPreview } from "./receipt-preview";
import { ReceiptSessions } from "./receipt-sessions";

interface ReceiptDialogProps {
  payment: Payment | null;
  onOpenChange: (open: boolean) => void;
}

/** O banco guarda o instante; no recibo vale o dia no fuso de quem atende. */
const paidDayOf = (payment: Payment) =>
  payment.paid_at ? format(parseISO(payment.paid_at), "yyyy-MM-dd") : payment.due_date;

export function ReceiptDialog({ payment, onOpenChange }: ReceiptDialogProps) {
  return (
    <Dialog open={!!payment} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-bold">Emitir recibo</DialogTitle>
          <DialogDescription className="text-base">
            {payment &&
              `${payment.customer?.name ?? "Paciente"}, ${formatCurrency(payment.amount)}, pago em ${format(parseISO(paidDayOf(payment)), "dd/MM/yyyy")}.`}
          </DialogDescription>
        </DialogHeader>
        {payment?.customer && (
          <ReceiptLoader key={payment.id} payment={payment} customerId={payment.customer.id} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReceiptLoader({ payment, customerId }: { payment: Payment; customerId: string }) {
  const profile = useProfile();
  const customer = useCustomer(customerId);
  const numbers = useAppQuery({
    queryKey: paymentKeys.receiptNumbers(),
    queryFn: () => paymentRepository.listReceiptNumbers(),
  });
  const queries = [profile, customer, numbers];

  if (queries.some(({ isLoading }) => isLoading)) {
    return <Skeleton className="h-72" aria-label="Carregando recibo" />;
  }

  if (queries.some(({ error }) => error) || profile.data === undefined || !customer.data || !numbers.data) {
    return (
      <Notice text="Não foi possível carregar os dados do recibo.">
        <Button variant="outline" onClick={() => queries.forEach(({ error, refetch }) => error && void refetch())}>
          <RotateCw className="size-3.5" />
          Tentar novamente
        </Button>
      </Notice>
    );
  }

  if (profile.data === null) {
    return (
      <Notice text="O recibo sai com os dados do seu perfil, que ainda não foi preenchido.">
        <ButtonLink to="/profile">Preencher perfil</ButtonLink>
      </Notice>
    );
  }
  if (!profile.data.content) {
    return <Notice text="O seu perfil não abre com a chave do cofre, e o recibo depende dele." />;
  }
  if (customer.data.unreadable) {
    return <Notice text="O cadastro deste paciente não abre com a chave do cofre, e o recibo depende dele." />;
  }
  if (!payerOf(customer.data, paidDayOf(payment))) {
    return (
      <Notice
        text={`${customer.data.name} era menor de idade no dia do pagamento, e o recibo sai no nome do responsável. Falta cadastrar essa pessoa.`}
      >
        <ButtonLink to={`/customers/${customerId}`}>Abrir cadastro</ButtonLink>
      </Notice>
    );
  }

  return (
    <ReceiptForm
      payment={payment}
      profile={profile.data.content}
      customer={customer.data}
      usedNumbers={numbers.data}
    />
  );
}

interface ReceiptFormProps {
  payment: Payment;
  profile: ProfessionalProfile;
  customer: Customer;
  usedNumbers: ReceiptNumber[];
}

function ReceiptForm({ payment, profile, customer, usedNumbers }: ReceiptFormProps) {
  const paidOn = paidDayOf(payment);
  const form = useReceiptForm({ payment, paidOn, profile, customer, usedNumbers });
  const { receipt, errors, download } = form;
  const payer = payerOf(customer, paidOn);
  const missingInProfile = [!profile.document && "CPF", !profile.city && "cidade"].filter(Boolean).join(" nem ");
  const needsHealthReceipt =
    profile.practice === "PSYCHOLOGY" && profile.isCrpActive && !(profile.document && isCnpj(profile.document));

  return (
    <>
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <AuthField
          id="receipt-number"
          label="Número do recibo"
          inputMode="numeric"
          autoComplete="off"
          value={form.numberText}
          error={errors.number}
          onChange={(event) => form.setNumberText(event.target.value)}
        />
        <AuthField
          id="receipt-issued-on"
          label="Data do recibo"
          type="date"
          value={form.issuedOn}
          error={errors.issuedOn}
          onChange={(event) => form.setIssuedOn(event.target.value)}
        />
        <div className="sm:col-span-2">
          <ReceiptSessions
            month={form.month}
            onMoveMonth={form.moveMonth}
            sessions={form.monthSessions}
            isLoading={form.isLoadingSessions}
            hasError={!!form.sessionsError}
            isSelected={form.isSelected}
            onToggle={form.toggleSession}
          />
        </div>
        <div className="sm:col-span-2">
          <AuthField
            id="receipt-service"
            label="Referente a"
            autoComplete="off"
            maxLength={200}
            value={form.service}
            error={errors.service}
            onChange={(event) => form.setService(event.target.value)}
          />
        </div>
      </div>

      {(missingInProfile || !payer?.cpf) && (
        <ul className="space-y-1 text-base text-muted-foreground">
          {missingInProfile && (
            <li>
              Seu perfil não tem {missingInProfile}. <TextLink to="/profile">Completar perfil</TextLink>
            </li>
          )}
          {!payer?.cpf && (
            <li>
              O cadastro de {payer?.name} não tem CPF.{" "}
              <TextLink to={`/customers/${customer.id}`}>Abrir cadastro</TextLink>
            </li>
          )}
        </ul>
      )}

      {needsHealthReceipt && <HealthReceiptNote customer={customer} amount={payment.amount} paidOn={paidOn} />}

      {receipt && <ReceiptPreview receipt={receipt} />}

      <DialogFooter>
        <Button
          variant="outline"
          disabled={!form.isValid || download.isPending}
          loading={download.isPending && download.variables === "docx"}
          onClick={() => download.mutate("docx")}
        >
          <FileText className="size-4" />
          Baixar Word
        </Button>
        <Button
          disabled={!form.isValid || download.isPending}
          loading={download.isPending && download.variables === "pdf"}
          onClick={() => download.mutate("pdf")}
        >
          <FileText className="size-4" />
          Baixar PDF
        </Button>
      </DialogFooter>
    </>
  );
}

function Notice({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-base">{text}</p>
      {children}
    </div>
  );
}

function ButtonLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Button nativeButton={false} render={<Link to={to} />}>
      {children}
    </Button>
  );
}

function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="font-medium text-foreground underline underline-offset-3">
      {children}
    </Link>
  );
}
