import { getDemoStore } from "@/features/demo/demo.store";
import { isDemo } from "@/shared/demo/demo-mode";
import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createDemoAnamnesisRepository } from "./anamnesis.demo.repository";
import { createSupabaseAnamnesisRepository } from "./anamnesis.supabase.repository";

export type AnamnesisRepository = ReturnType<typeof createSupabaseAnamnesisRepository>;

export const anamnesisRepository: AnamnesisRepository = isDemo
  ? createDemoAnamnesisRepository(getDemoStore())
  : createSupabaseAnamnesisRepository(supabase, vault);
