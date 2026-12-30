import { EditorContent, useEditorState } from "@tiptap/react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { useNoteEditor, type ReadableNote } from "../hooks/use-note-editor";
import type { NoteStart } from "../lib/note-document";
import { notesTabPath } from "../lib/note-path";
import type { NoteSession } from "../types/session-note.types";
import { NoteSaveProblem, NoteSaveStatus } from "./note-save-status";
import { NoteToolbar } from "./note-toolbar";
import { NoteVersionsButton } from "./note-versions-button";

interface NoteEditorProps {
  session: NoteSession;
  saved: ReadableNote | null;
  start: NoteStart;
}

export function NoteEditor({ session, saved: initial, start }: NoteEditorProps) {
  const navigate = useNavigate();
  const note = useNoteEditor({
    appointmentId: session.appointmentId,
    saved: initial,
    start,
    onSubmitted: () => navigate(notesTabPath(session.customerId)),
  });
  const { editor, state, saved, isFinished } = note;
  const isEmpty = useEditorState({ editor, selector: ({ editor: current }) => current.isEmpty });

  return (
    <div className="space-y-4">
      <NoteSaveProblem state={state} isJoining={note.isJoining} onJoin={note.join} onRetry={note.retry} />
      {start.isRestored && state.kind !== "changed" && (
        <p className="text-base text-muted-foreground">
          O texto que ainda não tinha sido salvo voltou deste aparelho.
        </p>
      )}

      {/* Sem recorte: a barra acompanha a rolagem de um texto longo. */}
      <Card className="gap-0 overflow-visible py-0">
        <NoteToolbar editor={editor} />
        <div className="relative">
          {isEmpty && (
            <p
              aria-hidden
              className="note-text pointer-events-none absolute top-5 left-5 text-muted-foreground sm:left-6"
            >
              Escreva a evolução aqui.
            </p>
          )}
          <EditorContent editor={editor} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border px-5 py-3 sm:px-6">
          <NoteSaveStatus state={state} />
          <div className="flex flex-wrap items-center gap-2">
            {isFinished && saved && saved.version > 1 && (
              <NoteVersionsButton appointmentId={session.appointmentId} version={saved.version} />
            )}
            {isFinished && state.kind === "unsent" && (
              <Button variant="outline" disabled={note.isSubmitting} onClick={note.discard}>
                Descartar correção
              </Button>
            )}
            <Button
              loading={note.isSubmitting}
              disabled={state.kind === "changed" || (isFinished && state.kind !== "unsent")}
              onClick={note.submit}
            >
              {isFinished ? "Salvar correção" : "Concluir evolução"}
            </Button>
          </div>
        </div>
      </Card>

      <p className="max-w-[70ch] text-base text-muted-foreground">
        {isFinished
          ? "Evolução concluída. Ao salvar uma correção, o texto anterior fica guardado."
          : "Conclua quando terminar. Depois ainda dá para corrigir, e cada correção guarda o texto anterior."}
      </p>
    </div>
  );
}
