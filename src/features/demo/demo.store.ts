import { addMonths, format, parseISO, subDays, subMonths, subYears } from "date-fns";
import type { Customer } from "@/features/customers/types/customer.types";
import { todayISODate } from "@/features/payments/constants/payment.labels";
import { planPayments, toPaidAt } from "@/features/payments/repository/payment.demo.repository";
import type { PaymentRow } from "@/features/payments/types/payment.types";
import type { ProfessionalProfile } from "@/features/profile/types/profile.types";
import type { Appointment, WeeklySlot } from "@/features/schedule/types/schedule.types";
import type { StoredNote } from "@/features/session-notes/types/session-note.types";
import type { Tables } from "@/shared/@types/database.types";
import { AmountMode, BillingPlanType, PaymentMethod, PaymentStatus } from "@/shared/types/domain.enums";
import { createDemoAnamnesis, createDemoNotes, type DemoNoteVersion } from "./demo.notes";
import { createDemoSchedule } from "./demo.schedule";

type Plan = Tables<"billing_plans">;

export type DemoStore = {
  ownerId: string;
  customers: Customer[];
  plans: Plan[];
  payments: PaymentRow[];
  slots: WeeklySlot[];
  appointments: Appointment[];
  profile: ProfessionalProfile;
  notes: StoredNote[];
  noteVersions: DemoNoteVersion[];
  anamneses: StoredNote[];
};

/** Quem atende na demonstração. Não existe no banco. */
export const DEMO_OWNER_ID = "00000000-0000-4000-8000-000000000000";

const PROFILE: ProfessionalProfile = {
  name: "Clara Nogueira",
  document: null,
  practice: "PSYCHOANALYSIS",
  psychologyTitle: null,
  crp: null,
  isCrpActive: false,
  otherTitle: null,
  otherRegistration: null,
  serviceName: "Sessão de psicanálise",
  city: "São Paulo/SP",
};

type Patient = {
  name: string;
  age?: number;
  guardian?: string;
  /** Pacote mensal; sem este campo, a sessão é avulsa. */
  sessions?: number;
  amount: number;
  /** Dias entre o vencimento do pacote e hoje. Mantém os dados vivos em qualquer data. */
  dueDaysAgo?: number;
  method?: PaymentMethod;
  notes?: string;
  inactive?: boolean;
  noEmail?: boolean;
  /** A cobrança mais recente ficou sem pagar. */
  late?: boolean;
  /** Mês atual por gerar, para o botão "Gerar cobranças" ter o que fazer. */
  notGenerated?: boolean;
};

// Todos inventados.
const PATIENTS: Patient[] = [
  { name: "Marina Lopes", age: 34, sessions: 4, amount: 720, dueDaysAgo: 12, notes: "Prefere confirmar por mensagem." },
  { name: "Téo Almeida", age: 11, guardian: "Carla Almeida", sessions: 4, amount: 640, dueDaysAgo: 18, notes: "Pagamento feito pela mãe, Carla." },
  { name: "Helena Cruz", age: 52, sessions: 4, amount: 800, dueDaysAgo: 3, method: "BANK_TRANSFER" },
  { name: "João Prado", sessions: 2, amount: 360, dueDaysAgo: 5, late: true },
  { name: "Lia Campos", age: 27, sessions: 4, amount: 600, dueDaysAgo: 21 },
  { name: "Caio Dias", sessions: 2, amount: 340, dueDaysAgo: 24, method: "CASH", noEmail: true },
  { name: "Otto Lima", sessions: 4, amount: 680, dueDaysAgo: 26, notGenerated: true },
  { name: "Davi Rocha", sessions: 4, amount: 720, dueDaysAgo: 28, notGenerated: true },
  { name: "Nina Sá", sessions: 4, amount: 600, dueDaysAgo: 9, inactive: true, notes: "Pausou o atendimento." },
  { name: "Rafael Nunes", age: 41, amount: 200 },
  { name: "Bruna Reis", amount: 180 },
  { name: "Alice Melo", amount: 190, method: "CREDIT_CARD", noEmail: true },
];

const HISTORY_MONTHS = 3;

const toISODate = (date: Date) => format(date, "yyyy-MM-dd");
const uuid = (group: number, index: number) =>
  `00000000-0000-4000-8000-${String(group).padStart(4, "0")}${String(index).padStart(8, "0")}`;
const toEmail = (name: string) =>
  `${name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, ".")}@exemplo.com`;

export function createDemoStore(today: string): DemoStore {
  const now = parseISO(today);
  const store: DemoStore = {
    ownerId: DEMO_OWNER_ID,
    customers: [],
    plans: [],
    payments: [],
    slots: [],
    appointments: [],
    profile: { ...PROFILE },
    notes: [],
    noteVersions: [],
    anamneses: [],
  };

  const addPayment = (
    plan: Plan,
    data: Pick<PaymentRow, "amount" | "due_date"> &
      Partial<Pick<PaymentRow, "reference_month" | "sequence">>,
    method: PaymentMethod | null,
  ) => {
    store.payments.push({
      id: uuid(3, store.payments.length + 1),
      owner_id: DEMO_OWNER_ID,
      customer_id: plan.customer_id,
      billing_plan_id: plan.id,
      notes: null,
      reference_month: null,
      sequence: null,
      status: method ? PaymentStatus.PAID : PaymentStatus.PENDING,
      paid_at: method ? toPaidAt(data.due_date) : null,
      payment_method: method,
      created_at: toPaidAt(data.due_date),
      updated_at: toPaidAt(data.due_date),
      ...data,
    });
  };

  PATIENTS.forEach((patient, index) => {
    const isPackage = patient.sessions !== undefined;
    const startDate = toISODate(
      subMonths(subDays(now, patient.dueDaysAgo ?? 30), HISTORY_MONTHS),
    );
    const createdAt = toPaidAt(startDate);
    const method = patient.method ?? PaymentMethod.PIX;

    const customer: Customer = {
      id: uuid(1, index + 1),
      owner_id: DEMO_OWNER_ID,
      name: patient.name,
      birthDate: patient.age
        ? toISODate(subDays(subYears(now, patient.age), 40 + index * 23))
        : null,
      // Sem CPF: um número válido poderia ser de alguém.
      cpf: null,
      guardian: patient.guardian ? { name: patient.guardian, cpf: null } : null,
      email: patient.noEmail ? null : toEmail(patient.name),
      phone: `(11) 90000-00${String(index + 1).padStart(2, "0")}`,
      notes: patient.notes ?? null,
      is_active: !patient.inactive,
      created_at: createdAt,
      updated_at: createdAt,
    };
    const plan: Plan = {
      id: uuid(2, index + 1),
      owner_id: DEMO_OWNER_ID,
      customer_id: customer.id,
      type: isPackage ? BillingPlanType.PACKAGE : BillingPlanType.SINGLE,
      amount: patient.amount,
      amount_mode: isPackage ? AmountMode.TOTAL : AmountMode.PER_OCCURRENCE,
      occurrences_per_month: patient.sessions ?? null,
      start_date: startDate,
      end_date: null,
      is_active: true,
      created_at: createdAt,
      updated_at: createdAt,
    };
    store.customers.push(customer);
    store.plans.push(plan);

    if (!isPackage) return;

    const months = Array.from({ length: HISTORY_MONTHS + 1 }, (_, position) =>
      toISODate(addMonths(now, position - HISTORY_MONTHS)),
    );
    const charges = months.flatMap((month) => planPayments(plan, month));
    const lastDue = charges.filter(({ due_date }) => due_date < today).at(-1)?.due_date;
    const currentMonth = today.slice(0, 7);

    for (const charge of charges) {
      const isCurrent = charge.due_date.startsWith(currentMonth);
      if (isCurrent && (patient.notGenerated || patient.inactive)) continue;
      const isOpen = charge.due_date > today || (patient.late && charge.due_date === lastDue);
      addPayment(plan, charge, isOpen ? null : method);
    }
  });

  // Sessões avulsas garantem algo recebido, a receber e atrasado em qualquer dia do mês.
  const planOf = (name: string) => {
    const customer = store.customers.find((current) => current.name === name);
    return store.plans.find((plan) => plan.customer_id === customer?.id)!;
  };
  const single = (name: string, daysAgo: number, method: PaymentMethod | null) => {
    const plan = planOf(name);
    addPayment(plan, { amount: plan.amount, due_date: toISODate(subDays(now, daysAgo)) }, method);
  };
  single("Rafael Nunes", 7, PaymentMethod.PIX);
  single("Rafael Nunes", 0, PaymentMethod.PIX);
  single("Rafael Nunes", -7, null);
  single("Bruna Reis", 22, PaymentMethod.PIX);
  single("Bruna Reis", 8, null);
  single("Alice Melo", 15, PaymentMethod.CREDIT_CARD);
  single("Alice Melo", -2, null);

  const customerIds = new Map(store.customers.map(({ id, name }) => [name, id]));
  const [marina] = store.customers;
  store.anamneses.push(createDemoAnamnesis(marina!.id, marina!.created_at));
  const schedule = createDemoSchedule(today, customerIds, uuid);
  return { ...store, ...schedule, ...createDemoNotes(schedule.appointments) };
}

let store: DemoStore | undefined;

/** Um só conjunto por aba, criado quando a demonstração pede dados pela primeira vez. */
export function getDemoStore() {
  store ??= createDemoStore(todayISODate());
  return store;
}
