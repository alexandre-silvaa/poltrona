import type { ReactNode } from "react";
import { parseISO } from "date-fns";
import { ArrowLeft, RotateCw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { SessionStatusText } from "@/features/schedule/components/session-status";
import { formatTime } from "@/features/schedule/lib/labels";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { SessionStatus } from "@/shared/types/domain.enums";
import { formatFullDay } from "@/shared/utils/date";
import { NoteEditor } from "../components/note-editor";
import { NotePageSkeleton } from "../components/note-page-skeleton";
import { NoteText } from "../components/note-text";
import type { ReadableNote } from "../hooks/use-note-editor";
import { useOpenedNote, type OpenedNote } from "../hooks/use-opened-note";
import { startOf } from "../lib/note-document";
import { isKnownDocument } from "../lib/note-extensions";
import { notesTabPath } from "../lib/note-path";
import type { NoteSession, StoredNote } from "../types/session-note.types";

/** Carregada só quando alguém abre uma evolução: o editor é a parte mais pesada do aplicativo. */
export default function SessionNotePage() {
  const { id = "", sessionId = "" } = useParams<{ id: string; sessionId: string }>();
  const { data, error, refetch } = useOpenedNote(sessionId);

  if (error) {
    const isMissing = (error as { code?: string }).code === "PGRST116";
    return (
      <div className="space-y-4">
        <BackLink customerId={id} />
        <Card className="items-start gap-3 px-5 py-6 text-base sm:px-6">
          <p>
            {isMissing
              ? "Esta sessão não existe mais."
              : "Não foi possível carregar a evolução. Se você escreveu algo sem conexão, o texto continua guardado neste aparelho."}
          </p>
          {!isMissing && (
            <Button variant="outline" onClick={() => refetch()}>
              <RotateCw />
              Tentar novamente
            </Button>
          )}
        </Card>
      </div>
    );
  }
  if (!data) return <NotePageSkeleton />;

  return (
    <div className="space-y-6">
      <Heading session={data.session} />
      <NoteBody key={sessionId} {...data} />
    </div>
  );
}

const isReadable = (note: StoredNote | null): note is ReadableNote | null => !note || !!note.content;

function NoteBody({ session, saved, copy }: OpenedNote) {
  if (!isReadable(saved)) {
    return (
      <Blocked>
        O texto desta evolução não abre com a chave do seu cofre. A edição está bloqueada para não
        apagar o que está guardado.
      </Blocked>
    );
  }
  const start = startOf(saved, copy);
  if (!isKnownDocument(start.content.doc)) {
    return (
      <>
        <Blocked>
          Esta evolução foi escrita em uma versão mais nova da Poltrona. Recarregue a página para
          editar.
        </Blocked>
        <Card className="px-5 py-5 sm:px-6">
          <NoteText doc={start.content.doc} />
        </Card>
      </>
    );
  }
  return <NoteEditor session={session} saved={saved} start={start} />;
}

function Blocked({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="max-w-[70ch] rounded-md border border-danger/40 p-4 text-base">
      {children}
    </p>
  );
}

function Heading({ session }: { session: NoteSession }) {
  const { customerId, customerName, date, startTime, status } = session;
  return (
    <div className="space-y-3">
      <BackLink customerId={customerId} />
      <div>
        <h1 className="text-3xl leading-tight font-bold tracking-tight wrap-anywhere">
          Evolução de {customerName}
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted-foreground">
          <p>
            Sessão de {formatFullDay(parseISO(date))}, às {formatTime(startTime)}
          </p>
          {status !== SessionStatus.DONE && <SessionStatusText status={status} />}
        </div>
      </div>
    </div>
  );
}

function BackLink({ customerId }: { customerId: string }) {
  return (
    <Button
      variant="ghost"
      className="-ml-2.5 text-muted-foreground"
      nativeButton={false}
      render={<Link to={notesTabPath(customerId)} />}
    >
      <ArrowLeft />
      Todas as evoluções
    </Button>
  );
}
