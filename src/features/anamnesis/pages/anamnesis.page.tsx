import { ArrowLeft, RotateCw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useCustomer } from "@/features/customers/hooks/use-customer";
import { NoteBody } from "@/features/session-notes/components/note-body";
import { NotePageSkeleton } from "@/features/session-notes/components/note-page-skeleton";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { useOpenedAnamnesis } from "../hooks/use-anamnesis";
import { registrationTabPath } from "../lib/anamnesis-path";
import { anamnesisTarget } from "../lib/anamnesis-target";

/** Carregada só quando alguém abre: traz o editor, a parte mais pesada do aplicativo. */
export default function AnamnesisPage() {
  const { id = "" } = useParams<{ id: string }>();
  const customer = useCustomer(id);
  const opened = useOpenedAnamnesis(id);
  const error = customer.error ?? opened.error;

  if (error) {
    const isMissing = (error as { code?: string }).code === "PGRST116";
    return (
      <div className="space-y-4">
        <BackLink customerId={id} />
        <Card className="items-start gap-3 px-5 py-6 text-base sm:px-6">
          <p>
            {isMissing
              ? "Paciente não encontrado."
              : "Não foi possível carregar a anamnese. Se você escreveu algo sem conexão, o texto continua guardado neste aparelho."}
          </p>
          {!isMissing && (
            <Button
              variant="outline"
              onClick={() => {
                if (customer.error) void customer.refetch();
                if (opened.error) void opened.refetch();
              }}
            >
              <RotateCw />
              Tentar novamente
            </Button>
          )}
        </Card>
      </div>
    );
  }
  if (!customer.data || !opened.data) return <NotePageSkeleton />;

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <BackLink customerId={id} />
        <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere">
          Anamnese de {customer.data.name}
        </h1>
      </div>
      <NoteBody key={id} target={anamnesisTarget(id)} exitPath={registrationTabPath(id)} {...opened.data} />
    </div>
  );
}

function BackLink({ customerId }: { customerId: string }) {
  return (
    <Button
      variant="ghost"
      className="-ml-2.5 text-muted-foreground"
      nativeButton={false}
      render={<Link to={registrationTabPath(customerId)} />}
    >
      <ArrowLeft />
      Cadastro do paciente
    </Button>
  );
}
