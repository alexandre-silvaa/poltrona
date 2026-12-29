import { getDemoStore } from "@/features/demo/demo.store";
import { isDemo } from "@/shared/demo/demo-mode";
import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createDemoCustomerRepository } from "./customer.demo.repository";
import { createSupabaseCustomerRepository } from "./customer.supabase.repository";

export type CustomerRepository = ReturnType<typeof createSupabaseCustomerRepository>;

export const customerRepository: CustomerRepository = isDemo
  ? createDemoCustomerRepository(getDemoStore())
  : createSupabaseCustomerRepository(supabase, vault);
