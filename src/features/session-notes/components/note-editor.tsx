import { useState, type ReactNode } from "react";
import { EditorContent, useEditorState } from "@tiptap/react";
import { useNavigate } from "react-router-dom";
import { ConfirmDialog } from "@/shared/components/confirm-dialog";
import { Button } from "@/shared/components/ui/button";
import { Card } from "@/shared/components/ui/card";
import { useNoteEditor, type ReadableNote } from "../hooks/use-note-editor";
import type { NoteStart } from "../lib/note-document";
import type { NoteTarget } from "../lib/note-target";
import { NoteSaveProblem, NoteSaveStatus } from "./note-save-status";
import { NoteToolbar } from "./note-toolbar";

interface NoteEditorProps {
  target: NoteTarget;
  saved: ReadableNote | null;
  start: NoteStart;
  exitPath: string;
  versions?: (version: number) => ReactNode;
}

export function NoteEditor({ target, saved: initial, start, exitPath, versions }: NoteEditorProps) {
  const navigate = useNavigate();
  const { texts } = target;
  const [isDiscarding, setIsDiscarding] = useState(false);
  const note = useNoteEditor({
    target,
    saved: initial,
    start,
    onSubmitted: () => navigate(exitPath),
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
              {texts.placeholder}
            </p>
          )}
          <EditorContent editor={editor} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t border-border px-5 py-3 sm:px-6">
          <NoteSaveStatus state={state} unsentText={texts.unsent} />
          <div className="flex flex-wrap items-center gap-2">
            {isFinished && saved && saved.version > 1 && versions?.(saved.version)}
            {isFinished && state.kind === "unsent" && (
              <Button variant="outline" disabled={note.isSubmitting} onClick={() => setIsDiscarding(true)}>
                {texts.discard}
              </Button>
            )}
            <Button
              loading={note.isSubmitting}
              disabled={state.kind === "changed" || (isFinished && state.kind !== "unsent")}
              onClick={note.submit}
            >
              {isFinished ? texts.correct : texts.finish}
            </Button>
          </div>
        </div>
      </Card>

      <p className="max-w-[70ch] text-base text-muted-foreground">
        {isFinished ? texts.finishedHint : texts.draftHint}
      </p>

      <ConfirmDialog
        open={isDiscarding}
        title={texts.discardQuestion}
        confirmLabel={texts.discard}
        onConfirm={() => {
          note.discard();
          setIsDiscarding(false);
        }}
        onClose={() => setIsDiscarding(false)}
      >
        O texto volta a ser o que está salvo. O que você escreveu depois se perde.
      </ConfirmDialog>
    </div>
  );
}
