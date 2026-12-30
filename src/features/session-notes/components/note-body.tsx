import type { ReactNode } from "react";
import { Card } from "@/shared/components/ui/card";
import type { ReadableNote } from "../hooks/use-note-editor";
import { startOf } from "../lib/note-document";
import { isKnownDocument } from "../lib/note-extensions";
import type { NoteTarget } from "../lib/note-target";
import type { OpenedNoteCopy, StoredNote } from "../types/session-note.types";
import { NoteEditor } from "./note-editor";
import { NoteText } from "./note-text";

interface NoteBodyProps {
  target: NoteTarget;
  saved: StoredNote | null;
  copy: OpenedNoteCopy | null;
  /** Para onde ir depois de salvar. */
  exitPath: string;
  /** Botão com os textos que as correções substituíram. */
  versions?: (version: number) => ReactNode;
}

const isReadable = (note: StoredNote | null): note is ReadableNote | null => !note || !!note.content;

export function NoteBody({ saved, copy, ...props }: NoteBodyProps) {
  if (!isReadable(saved)) {
    return (
      <Blocked>
        Este texto não abre com a chave do seu cofre. A edição está bloqueada para não apagar o que está
        guardado.
      </Blocked>
    );
  }
  const start = startOf(saved, copy);
  if (!isKnownDocument(start.content.doc)) {
    return (
      <>
        <Blocked>
          Este texto foi escrito em uma versão mais nova da Poltrona. Recarregue a página para editar.
        </Blocked>
        <Card className="px-5 py-5 sm:px-6">
          <NoteText doc={start.content.doc} />
        </Card>
      </>
    );
  }
  return <NoteEditor saved={saved} start={start} {...props} />;
}

function Blocked({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="max-w-[70ch] rounded-md border border-danger/40 p-4 text-base">
      {children}
    </p>
  );
}
