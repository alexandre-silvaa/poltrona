import { useState } from "react";
import { format, parseISO } from "date-fns";
import { Button } from "@/shared/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/components/ui/dialog";
import { formatFullDay } from "@/shared/utils/date";
import { useNoteVersions } from "../hooks/use-session-notes";
import { NoteText } from "./note-text";

/** Textos que as correções substituíram. Só leitura. */
export function NoteVersionsButton({ appointmentId, version }: { appointmentId: string; version: number }) {
  const [isOpen, setIsOpen] = useState(false);
  const { data: versions, error, refetch } = useNoteVersions(appointmentId, version, isOpen);

  return (
    <>
      <Button variant="ghost" className="-ml-2.5 sm:ml-0" onClick={() => setIsOpen(true)}>
        Versões anteriores
      </Button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="pr-8 text-lg leading-snug font-bold">Versões anteriores</DialogTitle>
            <DialogDescription>Cada correção guarda o texto que ela substituiu.</DialogDescription>
          </DialogHeader>
          {error ? (
            <div role="alert" className="space-y-3">
              <p>Não foi possível carregar as versões.</p>
              <Button variant="outline" onClick={() => refetch()}>
                Tentar novamente
              </Button>
            </div>
          ) : !versions ? (
            <p>Carregando…</p>
          ) : versions.length === 0 ? (
            <p>Esta evolução ainda não foi corrigida.</p>
          ) : (
            <ol className="divide-y divide-border">
              {versions.map(({ version: number, savedAt, content }) => {
                const date = parseISO(savedAt);
                return (
                  <li key={number} className="space-y-2 py-4 first:pt-0 last:pb-0">
                    <h3 className="text-base font-semibold">
                      {formatFullDay(date)}, às {format(date, "HH:mm")}
                    </h3>
                    {content ? <NoteText doc={content.doc} /> : <p>Este texto não abre.</p>}
                  </li>
                );
              })}
            </ol>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
