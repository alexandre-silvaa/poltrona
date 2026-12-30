import { Card, CardContent } from "@/shared/components/ui/card";
import { signatureOf } from "../lib/signature";
import type { ProfessionalProfile } from "../types/profile.types";

export function SignaturePreview({ profile }: { profile: ProfessionalProfile }) {
  const { name, title, registration } = signatureOf(profile);
  const hidesPsychology = profile.practice === "PSYCHOLOGY" && !profile.isCrpActive;

  return (
    <Card>
      <CardContent className="space-y-4">
        <h2 className="text-lg font-bold tracking-tight">Sua assinatura</h2>
        <div className="border-t border-foreground pt-3 text-center text-base">
          <p className="font-semibold wrap-anywhere">{name.trim() || "Seu nome"}</p>
          {title && <p className="wrap-anywhere">{title}</p>}
          {registration && <p className="wrap-anywhere">{registration}</p>}
        </div>
        {hidesPsychology && (
          <p className="text-muted-foreground">
            Com o CRP inativo, sai só o seu nome, sem o registro e sem o título de psicologia. Se você
            atende como psicanalista, escolha essa atuação.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
