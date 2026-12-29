import { getDemoStore } from "@/features/demo/demo.store";
import { isDemo } from "@/shared/demo/demo-mode";
import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createDemoPaymentRepository } from "./payment.demo.repository";
import { createSupabasePaymentRepository } from "./payment.supabase.repository";

export type PaymentRepository = ReturnType<typeof createSupabasePaymentRepository>;

export const paymentRepository: PaymentRepository = isDemo
  ? createDemoPaymentRepository(getDemoStore())
  : createSupabasePaymentRepository(supabase, vault);
