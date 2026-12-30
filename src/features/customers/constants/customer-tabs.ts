export const CUSTOMER_TABS = [
  { value: "pagamentos", label: "Pagamentos" },
  { value: "sessoes", label: "Sessões" },
  { value: "evolucoes", label: "Evoluções" },
  { value: "cadastro", label: "Cadastro" },
] as const;

export type CustomerTab = (typeof CUSTOMER_TABS)[number]["value"];

/** Aba pedida no endereço (`?aba=`). Qualquer valor desconhecido abre a primeira. */
export function parseCustomerTab(value: string | null): CustomerTab {
  return CUSTOMER_TABS.find((tab) => tab.value === value)?.value ?? "pagamentos";
}
