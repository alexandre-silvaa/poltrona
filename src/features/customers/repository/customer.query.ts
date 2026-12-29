import type { PaginationParams } from "@/shared/@types/pagination.types";
import { paginate } from "@/shared/utils/paginate";
import { matchesSearch } from "@/shared/utils/search";
import type { CustomerFilters, CustomerWithBillingPlan } from "../types/customer.types";

export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");

/**
 * Filtra, ordena e pagina no navegador: o servidor só guarda nomes cifrados e
 * não tem como fazer isso.
 */
export function findCustomers(
  customers: CustomerWithBillingPlan[],
  { page, pageSize, filters }: PaginationParams<CustomerFilters>,
) {
  const { search = "", isActive = "all", billingType = "all" } = filters ?? {};
  const found = customers
    .filter(
      (customer) =>
        matchesSearch(search, customer.name, customer.email) &&
        (isActive === "all" || customer.is_active === isActive) &&
        (billingType === "all" || customer.billingPlan?.type === billingType),
    )
    .sort(byName);
  return paginate(found, { page, pageSize });
}
