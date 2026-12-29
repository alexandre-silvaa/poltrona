import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";

interface SecretFieldProps extends ComponentProps<typeof Input> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
}

/** Campo da frase: escondido, com um botão para conferir o que foi digitado. */
export function SecretField({ id, label, hint, error, ...props }: SecretFieldProps) {
  const [isVisible, setIsVisible] = useState(false);
  const messageId = `${id}-message`;
  const message = error ?? hint;
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type={isVisible ? "text" : "password"}
          className="h-11 bg-card pr-12"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!error}
          aria-describedby={message ? messageId : undefined}
          {...props}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute top-0 right-0 size-11"
          aria-label={isVisible ? "Esconder a frase" : "Mostrar a frase"}
          aria-pressed={isVisible}
          onClick={() => setIsVisible((current) => !current)}
        >
          <Icon className="size-4" />
        </Button>
      </div>
      {message && (
        <p
          id={messageId}
          className={error ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
