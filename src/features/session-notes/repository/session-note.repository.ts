import { getDemoStore } from "@/features/demo/demo.store";
import { isDemo } from "@/shared/demo/demo-mode";
import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { vault } from "@/shared/vault/vault-session";
import { createDemoSessionNoteRepository } from "./session-note.demo.repository";
import { createSupabaseSessionNoteRepository } from "./session-note.supabase.repository";

export type SessionNoteRepository = ReturnType<typeof createSupabaseSessionNoteRepository>;

export const sessionNoteRepository: SessionNoteRepository = isDemo
  ? createDemoSessionNoteRepository(getDemoStore())
  : createSupabaseSessionNoteRepository(supabase, vault);
