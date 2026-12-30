import type { DemoStore } from "@/features/demo/demo.store";
import type { Customer, CustomerWithBillingPlan } from "../types/customer.types";
import { byName, findCustomers } from "./customer.query";
import type { CustomerRepository } from "./customer.repository";

export function createDemoCustomerRepository(store: DemoStore): CustomerRepository {
  const activePlan = (customerId: string) =>
    store.plans.find((plan) => plan.customer_id === customerId && plan.is_active);

  const withPlan = (customer: Customer): CustomerWithBillingPlan => {
    const plan = activePlan(customer.id);
    return { ...customer, billingPlan: plan ? { ...plan } : null };
  };

  const find = (id: string) => {
    const customer = store.customers.find((current) => current.id === id);
    if (!customer) {
      // Mesmo código do banco: a tela mostra "Paciente não encontrado".
      throw Object.assign(new Error("Paciente não encontrado."), { code: "PGRST116" });
    }
    return customer;
  };

  return {
    list: async (params) => findCustomers(store.customers.map(withPlan), params),

    getById: async (id) => withPlan(find(id)),

    countActive: async () => store.customers.filter((customer) => customer.is_active).length,

    listOptions: async () =>
      store.customers
        .filter((customer) => customer.is_active)
        .map(withPlan)
        .map(({ id, name, billingPlan }) => ({ id, name, billingPlan }))
        .sort(byName),

    async save(data, id) {
      const now = new Date().toISOString();
      const fields = {
        name: data.name,
        birthDate: data.birthDate || null,
        cpf: data.cpf || null,
        guardian: data.guardian ?? null,
        email: data.email || null,
        phone: data.phone || null,
        notes: data.notes || null,
        updated_at: now,
      };
      const planFields = {
        type: data.billingType,
        amount: data.amount,
        amount_mode: data.amountMode,
        occurrences_per_month: data.occurrencesPerMonth,
        start_date: data.startDate,
        updated_at: now,
      };

      let customer: Customer;
      if (id) {
        customer = Object.assign(find(id), fields);
      } else {
        customer = {
          id: crypto.randomUUID(),
          owner_id: store.ownerId,
          is_active: true,
          created_at: now,
          ...fields,
        };
        store.customers.push(customer);
      }

      const plan = activePlan(customer.id);
      if (plan) {
        Object.assign(plan, planFields);
      } else {
        store.plans.push({
          id: crypto.randomUUID(),
          owner_id: store.ownerId,
          customer_id: customer.id,
          end_date: null,
          is_active: true,
          created_at: now,
          ...planFields,
        });
      }

      return { ...customer };
    },

    async setActive(id, isActive) {
      return { ...Object.assign(find(id), { is_active: isActive }) };
    },
  };
}
