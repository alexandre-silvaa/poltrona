import type { ComponentType } from "react";
import type { ChainedCommands, Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import { Bold, Heading2, Italic, List, ListOrdered, Quote, Redo2, Undo2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";

type Tool = {
  label: string;
  Icon: ComponentType<{ "aria-hidden": true }>;
  run: (chain: ChainedCommands) => ChainedCommands;
  /** Só os que ligam e desligam. */
  isActive?: (editor: Editor) => boolean;
  isDisabled?: (editor: Editor) => boolean;
};

const TOOLS: Tool[] = [
  {
    label: "Título",
    Icon: Heading2,
    run: (chain) => chain.toggleHeading({ level: 2 }),
    isActive: (editor) => editor.isActive("heading"),
  },
  {
    label: "Negrito",
    Icon: Bold,
    run: (chain) => chain.toggleBold(),
    isActive: (editor) => editor.isActive("bold"),
  },
  {
    label: "Itálico",
    Icon: Italic,
    run: (chain) => chain.toggleItalic(),
    isActive: (editor) => editor.isActive("italic"),
  },
  {
    label: "Lista",
    Icon: List,
    run: (chain) => chain.toggleBulletList(),
    isActive: (editor) => editor.isActive("bulletList"),
  },
  {
    label: "Lista numerada",
    Icon: ListOrdered,
    run: (chain) => chain.toggleOrderedList(),
    isActive: (editor) => editor.isActive("orderedList"),
  },
  {
    label: "Citação",
    Icon: Quote,
    run: (chain) => chain.toggleBlockquote(),
    isActive: (editor) => editor.isActive("blockquote"),
  },
  { label: "Desfazer", Icon: Undo2, run: (chain) => chain.undo(), isDisabled: (editor) => !editor.can().undo() },
  { label: "Refazer", Icon: Redo2, run: (chain) => chain.redo(), isDisabled: (editor) => !editor.can().redo() },
];

export function NoteToolbar({ editor }: { editor: Editor }) {
  const states = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      TOOLS.map(({ isActive, isDisabled }) => ({
        isActive: isActive?.(current),
        isDisabled: isDisabled?.(current) ?? false,
      })),
  });

  return (
    <div
      role="group"
      aria-label="Formatação"
      className="sticky top-0 z-10 flex justify-between rounded-t-[inherit] border-b border-border bg-card px-1 py-1.5 sm:justify-start sm:gap-0.5 sm:px-4"
    >
      {TOOLS.map(({ label, Icon, run }, index) => {
        const { isActive, isDisabled } = states[index]!;
        return (
          <Button
            key={label}
            variant={isActive ? "default" : "ghost"}
            className="h-10 w-10 min-w-0 shrink px-0"
            title={label}
            aria-label={label}
            aria-pressed={isActive}
            disabled={isDisabled}
            // Sem isto o clique tira a seleção do texto.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => run(editor.chain().focus()).run()}
          >
            <Icon aria-hidden />
          </Button>
        );
      })}
    </div>
  );
}
