import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { getErrorMessage } from "@/shared/infrastructure/supabase/supabase-errors";
import { readLogo } from "../lib/read-logo";

interface LogoFieldProps {
  logo: string;
  disabled: boolean;
  onChange: (logo: string) => void;
}

export function LogoField({ logo, disabled, onChange }: LogoFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      onChange(await readLogo(file));
    } catch (cause) {
      setError(getErrorMessage(cause));
    }
  };

  return (
    <div role="group" aria-labelledby="profile-logo-label" className="space-y-1.5 sm:col-span-2">
      <p id="profile-logo-label" className="text-sm font-medium">
        Logotipo
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {logo && (
          // O papel do recibo é branco também no tema escuro.
          <img src={logo} alt="Seu logotipo" className="h-20 max-w-40 rounded-md border border-border bg-white object-contain p-2" />
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            // Permite escolher o mesmo arquivo outra vez.
            event.target.value = "";
          }}
        />
        <Button type="button" variant="outline" disabled={disabled} onClick={() => inputRef.current?.click()}>
          <ImagePlus className="size-4" />
          {logo ? "Trocar imagem" : "Escolher imagem"}
        </Button>
        {logo && (
          <Button type="button" variant="ghost" disabled={disabled} onClick={() => onChange("")}>
            <X className="size-4" />
            Remover
          </Button>
        )}
      </div>
      {error ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Opcional. Sai no alto do recibo.</p>
      )}
    </div>
  );
}
