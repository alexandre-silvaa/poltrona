import { format, parseISO } from "date-fns";
import { NotebookPen, RotateCw } from "lucide-react";
import { Link } from "react-router-dom";
import { NoteText } from "@/features/session-notes/components/note-text";
import { isEmptyDocument } from "@/features/session-notes/lib/note-document";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { formatFullDay } from "@/shared/utils/date";
import { useAnamnesis } from "../hooks/use-anamnesis";
import { anamnesisPath } from "../lib/anamnesis-path";

export function CustomerAnamnesisCard({ customerId }: { customerId: string }) {
  const { data, error, refetch } = useAnamnesis(customerId);
  const saved = data?.saved;
  const doc = saved?.content && !isEmptyDocument(saved.content.doc) ? saved.content.doc : null;
  const savedAt = saved && parseISO(saved.savedAt);

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-6">
        <h2 className="text-lg font-bold tracking-tight">Anamnese</h2>
        {data && (!saved || saved.content) && (
          <Button variant="outline" nativeButton={false} render={<Link to={anamnesisPath(customerId)} />}>
            <NotebookPen aria-hidden />
            {doc ? "Editar anamnese" : "Escrever anamnese"}
          </Button>
        )}
      </div>
      <div className="space-y-3 px-5 py-5 text-base sm:px-6">
        {data?.hasLocalCopy && (
          <p className="font-medium">Há um texto que ainda não foi salvo neste aparelho. Abra para continuar.</p>
        )}
        {error ? (
          <div role="alert" className="space-y-3">
            <p>Não foi possível carregar a anamnese.</p>
            <Button variant="outline" onClick={() => refetch()}>
              <RotateCw />
              Tentar novamente
            </Button>
          </div>
        ) : !data ? (
          <p className="text-muted-foreground">Carregando anamnese…</p>
        ) : saved && !saved.content ? (
          <p role="alert">A anamnese não abre com a chave do seu cofre.</p>
        ) : doc && savedAt ? (
          <>
            <p className="text-muted-foreground">
              {saved?.finishedAt ? "Salva" : "Rascunho salvo"} em {formatFullDay(savedAt)}, às{" "}
              {format(savedAt, "HH:mm")}.
            </p>
            <NoteText doc={doc} />
          </>
        ) : (
          <p className="max-w-[70ch] text-muted-foreground">
            Guarde aqui os dados iniciais do atendimento. Dá para colar de outro formulário.
          </p>
        )}
      </div>
    </Card>
  );
}
