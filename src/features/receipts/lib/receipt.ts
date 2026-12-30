import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Customer } from "@/features/customers/types/customer.types";
import type { ReceiptNumber } from "@/features/payments/types/payment.types";
import { signatureOf } from "@/features/profile/lib/signature";
import type { ProfessionalProfile } from "@/features/profile/types/profile.types";
import { isMinorOn } from "@/shared/utils/age";
import { formatCurrency } from "@/shared/utils/currency";
import { formatDocument, isCpf } from "@/shared/utils/document";
import { amountInWords } from "@/shared/utils/number-in-words";
import { wereHeld } from "./service-text";

export type Run = { text: string; bold?: boolean };

/** O recibo pronto. A prévia, o PDF e o Word mostram exatamente isto. */
export type Receipt = {
  title: string;
  body: Run[];
  statement: string;
  placeAndDate: string;
  /** Nome e documento, abaixo da linha de assinatura. */
  signature: string[];
  /** PNG, como `data:`. */
  logo: string | null;
  /** Sem extensão e sem o nome do paciente: o arquivo fica na pasta de downloads. */
  fileName: string;
};

type ReceiptCustomer = Pick<Customer, "name" | "birthDate" | "cpf" | "guardian">;

export type ReceiptInput = {
  profile: ProfessionalProfile;
  customer: ReceiptCustomer;
  amount: number;
  /** AAAA-MM-DD, como todas as datas aqui. */
  paidOn: string;
  method: string | null;
  referenceMonth: string | null;
  number: number;
  /** "dois atendimentos psicanalíticos online" */
  service: string;
  /** Dias das sessões pagas. */
  dates: string[];
  issuedOn: string;
};

const METHODS: Record<string, string> = {
  PIX: "via Pix",
  CREDIT_CARD: "com cartão de crédito",
  DEBIT_CARD: "com cartão de débito",
  BANK_TRANSFER: "por transferência",
  CASH: "em dinheiro",
};

const formatDay = (date: string) => format(parseISO(date), "dd/MM/yyyy");
const formatLong = (date: string) => format(parseISO(date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const listOf = (items: string[]) => new Intl.ListFormat("pt-BR").format(items);
export const formatReceiptNumber = (value: number) => String(value).padStart(3, "0");

/** Quem pagou: o responsável, se o paciente era menor de idade no dia. Nulo quando falta o cadastro dele. */
export function payerOf({ name, birthDate, cpf, guardian }: ReceiptCustomer, paidOn: string) {
  if (!birthDate || !isMinorOn(birthDate, paidOn)) return { name, cpf, isGuardian: false };
  return guardian && { name: guardian.name, cpf: guardian.cpf, isGuardian: true };
}

export const nextReceiptNumber = (used: ReceiptNumber[]) =>
  used.reduce((highest, { number }) => Math.max(highest, number), 0) + 1;

/** Nulo quando o paciente é menor de idade e não tem responsável cadastrado. */
export function receiptOf(input: ReceiptInput): Receipt | null {
  const { profile, customer, amount, paidOn, method, referenceMonth, number, service, issuedOn } = input;
  const payer = payerOf(customer, paidOn);
  if (!payer) return null;

  const { name, title, registration } = signatureOf(profile);
  const dates = [...input.dates].sort();
  const days = [...new Set(dates)];
  // O número não se separa de "nº" no fim da linha.
  const cpfPart = (cpf: string | null) => (cpf ? `, CPF nº\u00a0${formatDocument(cpf)}` : "");
  const documentLabel = profile.document && (isCpf(profile.document) ? "CPF" : "CNPJ");
  const document = profile.document && formatDocument(profile.document);
  const city = profile.city?.trim();

  const isAdvance = days.length > 0 && paidOn < days[0]!;
  const how = method && METHODS[method];

  const body: Run[] = [
    { text: "Eu, " },
    { text: name.trim(), bold: true },
    {
      text: [
        title && `, ${lowerFirst([title, registration].filter(Boolean).join(" "))}`,
        document && `, ${documentLabel} nº\u00a0${document}`,
        city && `, residente em ${city}`,
        `, declaro que recebi de ${payer.name}${payer.cpf ? `${cpfPart(payer.cpf)},` : ""} a quantia de `,
      ]
        .filter(Boolean)
        .join(""),
    },
    { text: `${formatCurrency(amount)} (${amountInWords(amount)})`, bold: true },
    {
      text: `, referente ao pagamento${isAdvance ? " antecipado" : ""}${how ? `, ${how},` : ""} de `,
    },
    { text: service.trim(), bold: true },
  ];
  if (payer.isGuardian) body.push({ text: ` de ${customer.name}${cpfPart(customer.cpf)}` });

  if (days.length > 0) {
    // Sessão que ainda vai acontecer não pode constar como realizada.
    const held = days.at(-1)! <= issuedOn ? `${wereHeld(service, dates.length)} ` : "";
    body.push(
      { text: `, ${held}${days.length === 1 ? "na seguinte data" : "nas seguintes datas"}: ` },
      { text: listOf(days.map(formatDay)), bold: true },
    );
  } else if (referenceMonth) {
    body.push({ text: `, no mês de ${format(parseISO(referenceMonth), "MMMM 'de' yyyy", { locale: ptBR })}` });
  }
  body.push({ text: "." });

  return {
    title: `RECIBO DE PAGAMENTO NÚMERO ${formatReceiptNumber(number)} - Via cliente`,
    body,
    statement: "Declaro que o presente recibo é emitido para fins de comprovação de pagamento.",
    placeAndDate: `${city ? `${city}, ` : ""}${formatLong(issuedOn)}.`,
    signature: [name.trim(), ...(document ? [`${documentLabel} ${document}`] : [])],
    logo: profile.logo ?? null,
    fileName: `recibo-${formatReceiptNumber(number)}-${issuedOn}`,
  };
}
