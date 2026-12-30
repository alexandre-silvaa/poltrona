import { getDemoStore } from "@/features/demo/demo.store";
import { isDemo } from "@/shared/demo/demo-mode";
import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createDemoProfileRepository } from "./profile.demo.repository";
import { createSupabaseProfileRepository } from "./profile.supabase.repository";

export type ProfileRepository = ReturnType<typeof createSupabaseProfileRepository>;

export const profileRepository: ProfileRepository = isDemo
  ? createDemoProfileRepository(getDemoStore())
  : createSupabaseProfileRepository(supabase, vault);
