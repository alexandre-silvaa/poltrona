import { useState } from "react";
import { parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { useNow } from "@/features/schedule/hooks/use-now";
import { formatTime } from "@/features/schedule/lib/labels";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { formatLongDay } from "@/shared/utils/date";
import { useNotesToWrite } from "../hooks/use-session-notes";
import { notePath } from "../lib/note-path";
import { NoteMark } from "./note-mark";

const LIMIT = 5;

/** Some quando não há nada a escrever: quem está em dia não precisa saber disso. */
export function NotesToWriteCard() {
  const { today } = useNow();
  const { data } = useNotesToWrite(today);
  const [showsAll, setShowsAll] = useState(false);

  if (!data?.length) return null;
  const visible = showsAll ? data : data.slice(0, LIMIT);

  return (
    <Card className="gap-0 py-0">
      <h2 className="border-b border-border px-5 py-4 text-xl font-bold tracking-tight sm:px-6">
        Evoluções para escrever
      </h2>
      <ul className="divide-y divide-border">
        {visible.map(({ appointmentId, customerId, customerName, date, startTime, hasDraft, hasLocalCopy }) => (
          <li
            key={appointmentId}
            className="flex flex-wrap items-center justify-between gap-x-4 px-5 py-2 sm:px-6"
          >
            <Link
              to={notePath(customerId, appointmentId)}
              className="flex min-h-11 min-w-0 flex-1 basis-60 flex-wrap items-center gap-x-3 rounded-md text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="font-semibold wrap-anywhere underline decoration-border underline-offset-4">
                {customerName}
              </span>
              <span className="text-muted-foreground">
                {formatLongDay(parseISO(date))}, às {formatTime(startTime)}
              </span>
            </Link>
            {hasLocalCopy ? <NoteMark>Não salva</NoteMark> : hasDraft && <NoteMark>Rascunho</NoteMark>}
          </li>
        ))}
      </ul>
      {data.length > visible.length && (
        <div className="border-t border-border p-3 text-right">
          <Button variant="ghost" size="sm" onClick={() => setShowsAll(true)}>
            Ver todas ({data.length})
          </Button>
        </div>
      )}
    </Card>
  );
}
