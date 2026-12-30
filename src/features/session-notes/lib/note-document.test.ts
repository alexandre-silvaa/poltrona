import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Session } from "@/features/schedule/types/schedule.types";
import { NoteText } from "../components/note-text";
import type { CustomerNote, NoteNode } from "../types/session-note.types";
import { EMPTY_DOCUMENT, isEmptyDocument, joinDocuments, sameContent, startOf } from "./note-document";
import { isKnownDocument } from "./note-extensions";
import { noteTimeline } from "./note-timeline";

const text = (value: string, ...marks: string[]): NoteNode => ({
  type: "text",
  text: value,
  ...(marks.length ? { marks: marks.map((type) => ({ type })) } : null),
});
const node = (type: string, ...content: NoteNode[]): NoteNode => ({ type, content });
const doc = (...content: NoteNode[]) => node("doc", ...content);
const paragraph = (value: string) => node("paragraph", text(value));

describe("texto da evolução", () => {
  it("vazio é sem letra nenhuma, mesmo com linhas e espaços", () => {
    expect(isEmptyDocument(EMPTY_DOCUMENT)).toBe(true);
    expect(isEmptyDocument(doc(paragraph("  "), node("bulletList", node("listItem", { type: "paragraph" }))))).toBe(true);
    expect(isEmptyDocument(doc(node("blockquote", paragraph("a"))))).toBe(false);
  });

  it("juntar mantém os dois inteiros, o salvo primeiro", () => {
    const joined = joinDocuments(doc(paragraph("salvo")), doc(paragraph("daqui")));
    expect(joined.type).toBe("doc");
    expect(joined.content!.at(0)).toEqual(paragraph("salvo"));
    expect(joined.content!.at(-1)).toEqual(paragraph("daqui"));
    expect(joined.content).toHaveLength(3);
  });

  it("compara o conteúdo, sem ligar para a ordem dos campos", () => {
    const a = { doc: doc({ type: "heading", attrs: { level: 2 }, content: [text("a")] }) };
    const b = { doc: doc({ content: [text("a")], attrs: { level: 2 }, type: "heading" }) };
    expect(sameContent(a, b)).toBe(true);
    expect(sameContent(a, { doc: doc(paragraph("a")) })).toBe(false);
  });
});

describe("com que texto o editor abre", () => {
  const content = (value: string, writer?: string) => ({ doc: doc(paragraph(value)), writer });
  const saved = (value: string, version: number, writer?: string) => ({
    appointmentId: "a1",
    content: content(value, writer),
    version,
    finishedAt: null,
    savedAt: "x",
  });

  it("sem cópia neste aparelho, abre o salvo, ou em branco", () => {
    expect(startOf(null, null)).toEqual({
      content: { doc: EMPTY_DOCUMENT },
      baseVersion: null,
      isRestored: false,
      sealedCopy: null,
    });
    expect(startOf(saved("a", 2), null)).toMatchObject({ content: content("a"), baseVersion: 2, isRestored: false });
  });

  it("a cópia volta sozinha, partindo da versão que tinha", () => {
    expect(startOf(null, { content: content("a"), baseVersion: null, sealed: "s" })).toMatchObject({
      baseVersion: null,
      isRestored: true,
    });
    expect(startOf(saved("a", 2), { content: content("ab"), baseVersion: 2, sealed: "s" })).toEqual({
      content: content("ab"),
      baseVersion: 2,
      isRestored: true,
      sealedCopy: "s",
    });
  });

  it("cópia igual ao salvo não é novidade", () => {
    expect(startOf(saved("a", 3, "x"), { content: content("a", "y"), baseVersion: 2, sealed: "s" })).toMatchObject({
      baseVersion: 3,
      isRestored: false,
      sealedCopy: "s",
    });
  });

  it("só acusa mudança em outro lugar se foi mesmo em outro lugar", () => {
    const copy = { content: content("ab", "eu"), baseVersion: 2, sealed: "s" };
    expect(startOf(saved("a", 3, "eu"), copy)).toMatchObject({ content: content("ab", "eu"), baseVersion: 3 });
    expect(startOf(saved("outro", 3, "outro"), copy)).toMatchObject({ content: content("ab", "eu"), baseVersion: 2 });
  });
});

describe("o que o editor aceita", () => {
  it("abre tudo o que a barra escreve", () => {
    const list = (type: string) => node(type, node("listItem", paragraph("a")));
    expect(isKnownDocument(EMPTY_DOCUMENT)).toBe(true);
    expect(
      isKnownDocument(
        doc(
          { type: "heading", attrs: { level: 2 }, content: [text("a")] },
          node("paragraph", text("a", "bold", "italic"), { type: "hardBreak" }),
          list("bulletList"),
          list("orderedList"),
          node("blockquote", paragraph("a")),
        ),
      ),
    ).toBe(true);
    expect(isKnownDocument(joinDocuments(doc(paragraph("a")), EMPTY_DOCUMENT))).toBe(true);
  });

  it.each<[string, NoteNode]>([
    ["elemento", doc(node("table", paragraph("a")))],
    ["marca", doc(node("paragraph", text("a", "highlight")))],
    ["montagem", doc(text("solto"))],
  ])("recusa %s que não conhece, em vez de apagar", (_, value) => {
    expect(isKnownDocument(value)).toBe(false);
  });
});

describe("mostrar a evolução", () => {
  const render = (value: NoteNode) => renderToStaticMarkup(createElement(NoteText, { doc: value }));

  it("desenha o que o editor escreve", () => {
    const html = render(
      doc(
        { type: "heading", attrs: { level: 2 }, content: [text("Tema")] },
        node("paragraph", text("Falou da "), text("mudança", "bold"), text(" e "), text("riu", "bold", "italic")),
        node("bulletList", node("listItem", paragraph("um"))),
        node("orderedList", node("listItem", paragraph("dois"))),
        node("blockquote", paragraph("três")),
        node("paragraph", text("a"), { type: "hardBreak" }, text("b")),
      ),
    );
    expect(html).toContain("<h4>Tema</h4>");
    expect(html).toContain("<p>Falou da <strong>mudança</strong> e <em><strong>riu</strong></em></p>");
    expect(html).toContain("<ul><li><p>um</p></li></ul>");
    expect(html).toContain("<ol><li><p>dois</p></li></ol>");
    expect(html).toContain("<blockquote><p>três</p></blockquote>");
    expect(html).toContain("a<br/>b");
  });

  it("mostra só o texto do que não conhece, e nunca vira HTML", () => {
    const html = render(doc(node("widget", paragraph("dentro")), paragraph("<script>x</script>")));
    expect(html).toContain("<p>dentro</p>");
    expect(html).not.toContain("<script>");
  });
});

describe("linha do tempo do paciente", () => {
  const session = (change: Partial<Session>): Session => ({
    key: "k",
    customerId: "c1",
    date: "2026-12-01",
    startTime: "14:00",
    status: "DONE",
    slotId: null,
    slotDate: null,
    appointmentId: "a1",
    ...change,
  });
  const note = (appointmentId: string, date: string, change: Partial<CustomerNote> = {}): CustomerNote => ({
    appointmentId,
    content: { doc: doc(paragraph("texto")) },
    version: 1,
    finishedAt: "fim",
    savedAt: "fim",
    session: { date, startTime: "14:00", status: "DONE" },
    ...change,
  });
  const summary = (...args: Parameters<typeof noteTimeline>) =>
    noteTimeline(...args).map(({ date, note: written, session: open }) => `${date} ${written ? "texto" : "vazia"} ${open ? "abre" : "-"}`);

  it("junta as escritas e as que faltam, da mais nova para a mais antiga", () => {
    const sessions = [
      session({ key: "1", appointmentId: "a1", date: "2026-12-01" }),
      session({ key: "2", appointmentId: "a2", date: "2026-12-08" }),
      session({ key: "3", appointmentId: null, date: "2026-12-15", status: "SCHEDULED" }),
      session({ key: "4", appointmentId: "a4", date: "2026-12-22", status: "CANCELED" }),
    ];
    expect(summary([note("a1", "2026-12-01")], sessions)).toEqual([
      "2026-12-15 vazia abre",
      "2026-12-08 vazia abre",
      "2026-12-01 texto -",
    ]);
  });

  it("a evolução aparece mesmo se a sessão saiu da agenda ou foi desmarcada", () => {
    const canceled = session({ appointmentId: "a2", date: "2026-12-08", status: "CANCELED" });
    expect(summary([note("a9", "2026-11-01"), note("a2", "2026-12-08")], [canceled])).toEqual([
      "2026-12-08 texto -",
      "2026-11-01 texto -",
    ]);
  });

  it("rascunho que ficou vazio conta como sem evolução, e o que não abre aparece", () => {
    const empty = note("a1", "2026-12-01", { finishedAt: null, content: { doc: EMPTY_DOCUMENT } });
    expect(summary([empty], [session({})])).toEqual(["2026-12-01 vazia abre"]);
    expect(summary([note("a1", "2026-12-01", { content: null })], [session({})])).toEqual(["2026-12-01 texto -"]);
  });
});
