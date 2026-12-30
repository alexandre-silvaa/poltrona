import { Fragment, type ReactNode } from "react";
import type { NoteNode } from "../types/session-note.types";

/**
 * Mostra a evolução sem carregar o editor. Só desenha o que está nesta lista: do
 * que não conhece aparece o texto, e nada guardado vira HTML.
 */
export function NoteText({ doc }: { doc: NoteNode }) {
  return <div className="note-text">{renderNodes(doc.content)}</div>;
}

const renderNodes = (nodes: NoteNode[] = []) =>
  nodes.map((node, index) => <Fragment key={index}>{renderNode(node)}</Fragment>);

function renderNode(node: NoteNode): ReactNode {
  const children = renderNodes(node.content);
  switch (node.type) {
    case "text":
      return (node.marks ?? []).reduce<ReactNode>((text, { type }) => {
        if (type === "bold") return <strong>{text}</strong>;
        if (type === "italic") return <em>{text}</em>;
        return text;
      }, node.text);
    case "paragraph":
      return <p>{children}</p>;
    // Fica abaixo do dia da sessão, que é o título de cada evolução.
    case "heading":
      return <h4>{children}</h4>;
    case "bulletList":
      return <ul>{children}</ul>;
    case "orderedList":
      return <ol start={typeof node.attrs?.start === "number" && node.attrs.start !== 1 ? node.attrs.start : undefined}>{children}</ol>;
    case "listItem":
      return <li>{children}</li>;
    case "blockquote":
      return <blockquote>{children}</blockquote>;
    case "hardBreak":
      return <br />;
    default:
      return children;
  }
}
