import { useState } from "react";
import { addMonths, endOfMonth, format, parseISO, startOfMonth } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { downloadBlob } from "@/features/backup/lib/download-file";
import type { Customer } from "@/features/customers/types/customer.types";
import { todayISODate } from "@/features/payments/constants/payment.labels";
import { paymentKeys } from "@/features/payments/hooks/payment.keys";
import { paymentRepository } from "@/features/payments/repository/payment.repository";
import type { Payment, ReceiptNumber } from "@/features/payments/types/payment.types";
import type { ProfessionalProfile } from "@/features/profile/types/profile.types";
import { useSessions } from "@/features/schedule/hooks/use-sessions";
import type { ScheduledSession } from "@/features/schedule/types/schedule.types";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { loadPart } from "@/shared/lib/load-part";
import { SessionStatus } from "@/shared/types/domain.enums";
import { nextReceiptNumber, receiptOf } from "../lib/receipt";
import { serviceText } from "../lib/service-text";

export type ReceiptFormat = "pdf" | "docx";

interface ReceiptFormInput {
  payment: Payment;
  paidOn: string;
  profile: ProfessionalProfile;
  customer: Customer;
  usedNumbers: ReceiptNumber[];
}

const toISODate = (date: Date) => format(date, "yyyy-MM-dd");

/** Falta e sessão desmarcada não entram no recibo. */
const canBeInReceipt = ({ status }: ScheduledSession) =>
  status === SessionStatus.DONE || status === SessionStatus.SCHEDULED;

function useMonthSessions(month: string, customerId: string) {
  const start = startOfMonth(parseISO(month));
  const query = useSessions(toISODate(start), toISODate(endOfMonth(start)), { customerId });
  return { ...query, sessions: query.data?.filter(canBeInReceipt) ?? [] };
}

export function useReceiptForm({ payment, paidOn, profile, customer, usedNumbers }: ReceiptFormInput) {
  const queryClient = useQueryClient();
  const firstMonth = payment.reference_month ?? payment.due_date;
  const [month, setMonth] = useState(firstMonth);
  const [numberText, setNumberText] = useState(() =>
    String(payment.receiptNumber ?? nextReceiptNumber(usedNumbers)),
  );
  const [issuedOn, setIssuedOn] = useState(todayISODate);
  /** Nulo enquanto a pessoa não mexe: vale a sugestão. */
  const [picked, setPicked] = useState<Map<string, string> | null>(null);
  const [writtenService, setWrittenService] = useState<string | null>(null);

  const first = useMonthSessions(firstMonth, customer.id);
  const shown = useMonthSessions(month, customer.id);

  // O pacote paga o mês; a avulsa, a sessão do dia do vencimento.
  const suggested = first.sessions.filter(({ date }) => payment.reference_month || date === payment.due_date);
  const selected = picked ?? new Map(suggested.map(({ key, date }) => [key, date]));
  const dates = [...selected.values()];
  // Sem sessão marcada, o pacote fica no plural e a avulsa é uma só.
  const service =
    writtenService ?? serviceText(profile.serviceName, dates.length || (payment.reference_month ? 0 : 1));

  const number = /^\d{1,6}$/.test(numberText.trim()) ? Number(numberText) : 0;
  const isRepeated = usedNumbers.some((used) => used.number === number && used.paymentId !== payment.id);
  const errors = {
    number: number === 0 ? "Informe o número" : isRepeated ? "Outro recibo já usa este número" : undefined,
    issuedOn: issuedOn ? undefined : "Informe a data",
    service: service.trim() ? undefined : "Informe o que foi pago",
  };

  const receipt = receiptOf({
    profile,
    customer,
    amount: payment.amount,
    paidOn,
    method: payment.payment_method,
    referenceMonth: payment.reference_month,
    number,
    service,
    dates,
    issuedOn: issuedOn || todayISODate(),
  });

  const download = useAppMutation({
    mutationFn: async (type: ReceiptFormat) => {
      if (!receipt) return;
      const blob =
        type === "pdf"
          ? await (await loadPart(() => import("../lib/receipt-pdf"))).createReceiptPdf(receipt)
          : await (await loadPart(() => import("../lib/receipt-docx"))).createReceiptDocx(receipt);
      // Primeiro o número fica guardado: um recibo entregue não pode repetir o de outro.
      if (payment.receiptNumber !== number) await paymentRepository.saveReceiptNumber(payment.id, number);
      downloadBlob(blob, `${receipt.fileName}.${type}`);
    },
    onSuccess: () => {
      toast.success("Recibo baixado.");
      return queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    },
  });

  return {
    receipt,
    errors,
    isValid: !Object.values(errors).some(Boolean) && !first.isLoading,
    numberText,
    setNumberText,
    issuedOn,
    setIssuedOn,
    service,
    setService: setWrittenService,
    month,
    moveMonth: (step: number) => setMonth(toISODate(addMonths(startOfMonth(parseISO(month)), step))),
    monthSessions: shown.sessions,
    isLoadingSessions: shown.isLoading,
    sessionsError: shown.error,
    isSelected: (key: string) => selected.has(key),
    toggleSession: ({ key, date }: ScheduledSession) => {
      const next = new Map(selected);
      if (!next.delete(key)) next.set(key, date);
      setPicked(next);
    },
    download,
  };
}
