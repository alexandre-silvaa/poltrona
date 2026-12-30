import { useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { Shuffle } from "lucide-react";
import { useForm } from "react-hook-form";
import { AuthShell } from "@/features/auth/components/auth-shell";
import { Button } from "@/shared/components/ui/button";
import { generatePassphrase, normalizePassphrase } from "@/shared/vault/crypto/passphrase";
import { newPassphraseSchema, type NewPassphraseFormData } from "../schemas/vault.schema";
import { SecretField } from "./secret-field";
import { SignOutButton } from "./sign-out-button";

type Mode = "suggestion" | "typing-suggestion" | "own";

export function ChoosePassphrase({ onChoose }: { onChoose: (passphrase: string) => void }) {
  const [mode, setMode] = useState<Mode>("suggestion");
  const [suggestion, setSuggestion] = useState(generatePassphrase);

  if (mode === "suggestion") {
    return (
      <AuthShell
        title="Crie a frase do cofre"
        description="Ela cifra nomes, contatos e observações antes de saírem deste aparelho. Nem quem cuida do sistema consegue ler."
        footer={<SignOutButton />}
      >
        <div className="space-y-3">
          <p className="rounded-md border border-border bg-card p-5 font-serif text-2xl leading-snug">
            {suggestion}
          </p>
          <p className="text-muted-foreground">
            Anote em papel ou em um gerenciador de senhas. É diferente da senha da conta, e você vai
            digitá-la sempre que abrir a Poltrona.
          </p>
          <p className="text-muted-foreground">
            Se o navegador oferecer para salvar a frase, recuse: ela pode ficar no lugar da senha da
            conta.
          </p>
        </div>
        <Button className="h-11 w-full text-base" onClick={() => setMode("typing-suggestion")}>
          Anotei, continuar
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            className="h-11 flex-1 bg-card"
            onClick={() => setSuggestion(generatePassphrase())}
          >
            <Shuffle />
            Sortear outra
          </Button>
          <Button variant="outline" className="h-11 flex-1 bg-card" onClick={() => setMode("own")}>
            Escrever a minha
          </Button>
        </div>
      </AuthShell>
    );
  }

  return mode === "typing-suggestion" ? (
    <TypeSuggestion
      suggestion={suggestion}
      onChoose={onChoose}
      onBack={() => setMode("suggestion")}
    />
  ) : (
    <OwnPassphrase onChoose={onChoose} onBack={() => setMode("suggestion")} />
  );
}

interface StepProps {
  onChoose: (passphrase: string) => void;
  onBack: () => void;
}

function TypeSuggestion({ suggestion, onChoose, onBack }: StepProps & { suggestion: string }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { typed: "" } });

  const submit = handleSubmit(({ typed }) => {
    if (normalizePassphrase(typed) === suggestion) onChoose(suggestion);
    else setError("typed", { message: "Não é igual à frase que você anotou" });
  });

  return (
    <AuthShell
      title="Digite a frase"
      description="Use a sua anotação, para ter certeza de que está certa."
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <SecretField
          id="typed"
          label="Frase do cofre"
          autoFocus
          error={errors.typed?.message}
          {...register("typed")}
        />
        <Button type="submit" className="h-11 w-full text-base">
          Continuar
        </Button>
        <Button type="button" variant="outline" className="h-11 w-full bg-card" onClick={onBack}>
          Ver a frase de novo
        </Button>
      </form>
    </AuthShell>
  );
}

function OwnPassphrase({ onChoose, onBack }: StepProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewPassphraseFormData>({
    resolver: yupResolver(newPassphraseSchema),
    defaultValues: { passphrase: "", confirmation: "" },
  });

  return (
    <AuthShell
      title="Escreva a sua frase"
      description="Junte palavras que só façam sentido para você. Evite trecho de música, versículo ou nome da família."
    >
      <form
        onSubmit={handleSubmit(({ passphrase }) => onChoose(passphrase))}
        className="space-y-4"
        noValidate
      >
        <SecretField
          id="passphrase"
          label="Frase do cofre"
          hint="Pelo menos 4 palavras. Maiúsculas não fazem diferença."
          autoFocus
          error={errors.passphrase?.message}
          {...register("passphrase")}
        />
        <SecretField
          id="confirmation"
          label="Repita a frase"
          error={errors.confirmation?.message}
          {...register("confirmation")}
        />
        <Button type="submit" className="h-11 w-full text-base">
          Continuar
        </Button>
        <Button type="button" variant="outline" className="h-11 w-full bg-card" onClick={onBack}>
          Usar uma frase sorteada
        </Button>
      </form>
    </AuthShell>
  );
}
