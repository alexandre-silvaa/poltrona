import { parseISO } from "date-fns";
import { ArrowLeft, RotateCw } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { SessionStatusText } from "@/features/schedule/components/session-status";
import { formatTime } from "@/features/schedule/lib/labels";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { SessionStatus } from "@/shared/types/domain.enums";
import { formatFullDay } from "@/shared/utils/date";
import { NoteBody } from "../components/note-body";
import { NotePageSkeleton } from "../components/note-page-skeleton";
import { NoteVersionsButton } from "../components/note-versions-button";
import { useOpenedNote } from "../hooks/use-opened-note";
import { notesTabPath } from "../lib/note-path";
import { sessionNoteTarget } from "../lib/session-note-target";
import type { NoteSession } from "../types/session-note.types";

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
      <NoteBody
        key={sessionId}
        target={sessionNoteTarget(sessionId)}
        saved={data.saved}
        copy={data.copy}
        exitPath={notesTabPath(data.session.customerId)}
        versions={(version) => <NoteVersionsButton appointmentId={sessionId} version={version} />}
      />
    </div>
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
