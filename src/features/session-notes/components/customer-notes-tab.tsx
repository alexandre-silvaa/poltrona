import { useState } from "react";
import { parseISO } from "date-fns";
import { NotebookPen, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { NewSessionDialog, type NewSessionDefaults } from "@/features/schedule/components/new-session-dialog";
import { ScheduleMessage, ScheduleSkeleton } from "@/features/schedule/components/schedule-message";
import { SessionStatusText } from "@/features/schedule/components/session-status";
import { useNow } from "@/features/schedule/hooks/use-now";
import { useSessions } from "@/features/schedule/hooks/use-sessions";
import { formatTime } from "@/features/schedule/lib/labels";
import { moveDay } from "@/features/schedule/lib/week";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { SessionStatus } from "@/shared/types/domain.enums";
import { formatFullDay } from "@/shared/utils/date";
import { useOpenNote } from "../hooks/use-open-note";
import { useCustomerNotes } from "../hooks/use-session-notes";
import { notePath } from "../lib/note-path";
import { noteTimeline, type TimelineItem } from "../lib/note-timeline";
import { localNoteCopies } from "../repository/local-note-copies";
import { NoteMark } from "./note-mark";
import { NoteText } from "./note-text";

/** Até onde oferecer sessões sem evolução. As escritas aparecem todas. */
const DAYS_BEHIND = 90;
const PAGE_SIZE = 10;

interface CustomerNotesTabProps {
  customerId: string;
  canCreate: boolean;
}

export function CustomerNotesTab({ customerId, canCreate }: CustomerNotesTabProps) {
  const { today } = useNow();
  const notes = useCustomerNotes(customerId);
  const sessions = useSessions(moveDay(today, -DAYS_BEHIND), today, { customerId });
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [creating, setCreating] = useState<NewSessionDefaults | null>(null);

  const items = notes.data && sessions.data && noteTimeline(notes.data, sessions.data);
  const localIds = localNoteCopies.ids();
  const retry = () => {
    if (notes.error) void notes.refetch();
    if (sessions.error) void sessions.refetch();
  };

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-6">
        <h2 className="text-xl font-bold tracking-tight">Evoluções</h2>
        {canCreate && (
          <Button variant="outline" onClick={() => setCreating({ customerId, date: today })}>
            <Plus />
            Nova sessão
          </Button>
        )}
      </div>

      {notes.error || sessions.error ? (
        <div role="alert">
          <ScheduleMessage
            action={
              <Button variant="outline" onClick={retry}>
                Tentar novamente
              </Button>
            }
          >
            Não foi possível carregar as evoluções.
          </ScheduleMessage>
        </div>
      ) : !items ? (
        <ScheduleSkeleton label="Carregando evoluções" />
      ) : items.length === 0 ? (
        <ScheduleMessage>
          Nenhuma sessão até hoje. Quando a primeira acontecer, a evolução dela é escrita aqui.
        </ScheduleMessage>
      ) : (
        <ol className="divide-y divide-border">
          {items.slice(0, limit).map((item) => (
            <NoteItem
              key={item.key}
              customerId={customerId}
              item={item}
              isOnlyHere={!!item.note && localIds.includes(item.note.appointmentId)}
            />
          ))}
        </ol>
      )}

      {items && items.length > limit && (
        <div className="border-t border-border p-3 text-center">
          <Button variant="ghost" onClick={() => setLimit(limit + PAGE_SIZE)}>
            Mostrar mais
          </Button>
        </div>
      )}
      <NewSessionDialog defaults={creating} onClose={() => setCreating(null)} />
    </Card>
  );
}

interface NoteItemProps {
  customerId: string;
  item: TimelineItem;
  /** Há mudanças que o servidor ainda não tem. */
  isOnlyHere: boolean;
}

function NoteItem({ customerId, item, isOnlyHere }: NoteItemProps) {
  const { openNote, isPending } = useOpenNote();
  const { date, startTime, status, note, session } = item;
  const day = `${formatFullDay(parseISO(date))}, às ${formatTime(startTime)}`;
  const isDraft = !!note && !note.finishedAt;
  const action = isDraft ? "Continuar" : "Corrigir";

  return (
    <li className="space-y-2 px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h3 className="text-base font-semibold">{day}</h3>
          {status !== SessionStatus.DONE && <SessionStatusText status={status} />}
          {isOnlyHere ? <NoteMark>Mudança não salva</NoteMark> : isDraft && <NoteMark>Rascunho</NoteMark>}
        </div>
        {note && (
          <Button
            variant="ghost"
            className="-mx-2.5"
            nativeButton={false}
            render={<Link to={notePath(customerId, note.appointmentId)} />}
            aria-label={`${action}: ${day}`}
          >
            {action}
          </Button>
        )}
        {session && (
          <Button
            variant="outline"
            loading={isPending}
            aria-label={`Escrever: ${day}`}
            onClick={() => openNote(session)}
          >
            <NotebookPen />
            Escrever
          </Button>
        )}
      </div>
      {note &&
        (note.content ? (
          <NoteText doc={note.content.doc} />
        ) : (
          <p className="text-base text-muted-foreground">Este texto não abre com a chave do seu cofre.</p>
        ))}
    </li>
  );
}
