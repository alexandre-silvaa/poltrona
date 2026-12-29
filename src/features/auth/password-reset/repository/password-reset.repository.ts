import { supabase } from "@/shared/infrastructure/supabase/supabase.client";
import { createPasswordResetRepository } from "./create-password-reset-repository";

export const passwordResetRepository = createPasswordResetRepository(supabase.auth);
