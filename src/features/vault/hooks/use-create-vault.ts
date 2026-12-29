import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { generateRecoveryCode } from "@/shared/vault/crypto/recovery-code";
import { vaultKeys } from "../lib/forget-opened-data";
import { useVaultAccess } from "./use-vault-access";

type Step = "passphrase" | "code" | "check";

const isConflict = (error: unknown) => (error as { code?: string } | null)?.code === "23505";

export function useCreateVault() {
  const access = useVaultAccess();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>("passphrase");
  const [passphrase, setPassphrase] = useState("");
  const [code] = useState(generateRecoveryCode);

  const mutation = useAppMutation({
    gcTime: 0,
    mutationFn: async () => {
      try {
        await access.create(passphrase, code);
      } catch (error) {
        if (!isConflict(error)) throw error;
        // Outra aba ou aparelho criou primeiro. Vale o de lá.
        toast.warning("Esta conta já tem um cofre, criado em outro lugar.", {
          description: "Use a frase e o código de lá. Jogue fora os que apareceram aqui: eles não valem.",
          duration: Infinity,
          closeButton: true,
        });
        await queryClient.invalidateQueries({ queryKey: vaultKeys.exists });
      }
    },
  });

  return {
    step,
    code,
    isPending: mutation.isPending,
    onPassphrase: (value: string) => {
      setPassphrase(value);
      setStep("code");
    },
    onCodeSaved: () => setStep("check"),
    onBackToCode: () => setStep("code"),
    onConfirm: () => mutation.mutate(),
  };
}
