import { getDemoStore } from "@/features/demo/demo.store";
import { isDemo } from "@/shared/demo/demo-mode";
import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createDemoScheduleRepository } from "./schedule.demo.repository";
import { createSupabaseScheduleRepository } from "./schedule.supabase.repository";

export type ScheduleRepository = ReturnType<typeof createSupabaseScheduleRepository>;

export const scheduleRepository: ScheduleRepository = isDemo
  ? createDemoScheduleRepository(getDemoStore())
  : createSupabaseScheduleRepository(supabase, vault);
