import { useEffect, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useEditor, type Editor } from "@tiptap/react";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { VaultError } from "@/shared/vault/vault-error";
import { createNoteAutosave } from "../lib/note-autosave";
import { isEmptyDocument, joinDocuments, type NoteStart } from "../lib/note-document";
import { NOTE_EXTENSIONS } from "../lib/note-extensions";
import type { NoteTarget } from "../lib/note-target";
import { adaptPastedHtml } from "../lib/pasted-html";
import type { NoteContent, NoteNode, StoredNote } from "../types/session-note.types";
import { waitWhileLeaving } from "./use-opened-note";

export type ReadableNote = StoredNote & { content: NoteContent };

interface UseNoteEditorOptions {
  target: NoteTarget;
  saved: ReadableNote | null;
  start: NoteStart;
  /** Depois de concluir ou de salvar a correção. */
  onSubmitted: () => void;
}

const docOf = (editor: Editor) => editor.getJSON() as NoteNode;

export function useNoteEditor({ target: initialTarget, start, onSubmitted, ...options }: UseNoteEditorOptions) {
  const queryClient = useQueryClient();
  // Quem usa remonta o editor para trocar de texto.
  const [target] = useState(initialTarget);
  const { texts } = target;
  const [saved, setSaved] = useState(options.saved);
  const isFinished = !!saved?.finishedAt;

  const [autosave] = useState(() =>
    createNoteAutosave({
      ...start,
      appointmentId: target.id,
      writer: crypto.randomUUID(),
      sendsAlone: !isFinished,
      savedAt: saved?.savedAt ?? null,
      save: target.save,
      copies: target.copies,
    }),
  );
  const state = useSyncExternalStore(autosave.subscribe, autosave.getState);

  /** O que esta versão não conhece, fora do texto, segue junto. */
  const withDoc = (doc: NoteNode): NoteContent => ({ ...start.content, doc });

  const editor = useEditor({
    extensions: NOTE_EXTENSIONS,
    content: start.content.doc,
    autofocus: "end",
    editorProps: {
      transformPastedHTML: adaptPastedHtml,
      attributes: {
        class: "note-text min-h-[45svh] px-5 py-5 outline-none sm:px-6",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": texts.fieldLabel,
      },
    },
    onUpdate: ({ editor: current }) => autosave.change(withDoc(docOf(current))),
  });

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void autosave.flush();
    };
    const onUnload = (event: BeforeUnloadEvent) => {
      const current = autosave.getState();
      if (current.kind === "failed" && current.hasNoCopy) event.preventDefault();
    };
    autosave.enter();
    window.addEventListener("online", autosave.retry);
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("online", autosave.retry);
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("visibilitychange", onHide);
      const left = autosave.leave();
      waitWhileLeaving(target.id, left);
      void left.then(() => queryClient.invalidateQueries({ queryKey: target.listsKey }));
    };
  }, [target, autosave, queryClient]);

  const submit = useAppMutation({
    mutationFn: () => autosave.submit({ finish: !isFinished }),
    onSuccess: () => {
      toast.success(isFinished ? texts.corrected : texts.finished);
      onSubmitted();
    },
  });

  const join = useAppMutation({
    mutationFn: async () => {
      const current = await target.get(target.id);
      if (!current?.content) throw new VaultError("vault_unreadable");
      return { ...current, content: current.content };
    },
    onSuccess: (current) => {
      const doc = joinDocuments(current.content.doc, docOf(editor));
      editor.commands.setContent(doc, { emitUpdate: false });
      autosave.rebase(current.version, withDoc(doc), !!current.finishedAt);
      setSaved(current);
    },
  });

  const discard = () => {
    if (!saved) return;
    editor.commands.setContent(saved.content.doc, { emitUpdate: false });
    autosave.discard(saved);
    toast.success(texts.discarded);
  };

  return {
    editor,
    state,
    saved,
    isFinished,
    submit: () => {
      if (isEmptyDocument(docOf(editor))) toast.error("Escreva algo antes de salvar.");
      else submit.mutate();
    },
    isSubmitting: submit.isPending,
    join: () => join.mutate(),
    isJoining: join.isPending,
    retry: autosave.retry,
    discard,
  };
}
