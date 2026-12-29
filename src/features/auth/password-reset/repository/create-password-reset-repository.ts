import type { SupabaseClient } from "@supabase/supabase-js";
import type { ChangePasswordInput } from "../types/password-reset.types";

export type PasswordResetAuth = Pick<
  SupabaseClient["auth"],
  "resetPasswordForEmail" | "verifyOtp" | "updateUser" | "signOut"
>;

export function createPasswordResetRepository(auth: PasswordResetAuth) {
  // O código só vale uma vez. Se ele passou e a senha foi recusada, a próxima
  // tentativa troca só a senha, sem pedir outro código.
  let verified: string | null = null;

  return {
    /** Não revela se o e-mail tem conta: o Supabase responde igual nos dois casos. */
    async requestCode(email: string): Promise<void> {
      const { error } = await auth.resetPasswordForEmail(email);
      if (error) throw error;
    },

    async changePassword({ email, code, password }: ChangePasswordInput) {
      const attempt = `${email} ${code}`;

      if (verified !== attempt) {
        const { error } = await auth.verifyOtp({ email, token: code, type: "recovery" });
        if (error) throw error;
        verified = attempt;
      }

      const { error } = await auth.updateUser({ password });
      if (error) throw error;
      verified = null;

      // Quem conhecia a senha antiga perde o acesso.
      const { error: signOutError } = await auth.signOut({ scope: "others" });
      return { othersSignedOut: !signOutError };
    },
  };
}
