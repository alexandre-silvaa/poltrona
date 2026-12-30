import { addHours, parseISO } from "date-fns";
import type { NoteNode, NoteVersion, StoredNote } from "@/features/session-notes/types/session-note.types";
import type { Appointment } from "@/features/schedule/types/schedule.types";
import { SessionStatus } from "@/shared/types/domain.enums";

export type DemoNoteVersion = NoteVersion & { appointmentId: string };

const text = (value: string, mark?: "bold" | "italic"): NoteNode => ({
  type: "text",
  text: value,
  ...(mark ? { marks: [{ type: mark }] } : null),
});
const node = (type: string, ...content: NoteNode[]): NoteNode => ({ type, content });
const paragraph = (...parts: (string | NoteNode)[]) =>
  node("paragraph", ...parts.map((part) => (typeof part === "string" ? text(part) : part)));
const quote = (value: string) => node("blockquote", paragraph(value));
const list = (...items: string[]) =>
  node("bulletList", ...items.map((item) => node("listItem", paragraph(item))));
const heading = (value: string): NoteNode => ({ ...node("heading", text(value)), attrs: { level: 2 } });

// Textos inventados e neutros: não descrevem ninguém nem sugerem diagnóstico.
const TEXTS: NoteNode[][] = [
  [
    paragraph("Chegou falando da semana cheia. O cansaço apareceu primeiro como reclamação do trabalho e depois como falta de tempo para si."),
    paragraph("Retomou a ideia de pausa que tinha surgido na sessão anterior."),
  ],
  [
    paragraph("Trouxe um sonho com a casa da infância."),
    quote("A porta estava aberta, mas eu não entrava."),
    paragraph("Associou a imagem a uma decisão que vem adiando."),
  ],
  [
    paragraph("Sessão mais silenciosa. O silêncio foi ", text("acolhido", "italic"), ", sem pressa de preencher."),
    paragraph("No fim, disse que foi bom não precisar explicar."),
  ],
  [
    heading("Temas da sessão"),
    list("A conversa com a irmã", "O convite para mudar de função", "A vontade de voltar a desenhar"),
    paragraph("Os três voltam à mesma pergunta: o que é escolha e o que é costume."),
  ],
  [
    paragraph("Contou de um desentendimento no trabalho e do esforço para não responder na hora."),
    paragraph("Reconheceu nessa contenção algo ", text("antigo", "bold"), "."),
  ],
  [paragraph("Falou das férias e da dificuldade de não planejar cada dia. Riu ao perceber que fez uma lista para descansar.")],
  [
    paragraph("Voltou ao tema da mudança de cidade, agora com menos receio."),
    quote("Parece que a casa nova já é um pouco minha."),
  ],
  [paragraph("Começou por assuntos práticos. Na segunda metade, falou da falta que sente dos amigos e de como evita ligar primeiro.")],
];

const DRAFT = [paragraph("Falou da viagem e do reencontro com a família. Retomar o que disse sobre ")];
/** O texto das férias, antes de ser corrigido. */
const CORRECTED = 5;
const BEFORE_CORRECTION = [paragraph("Falou das férias e da dificuldade de não planejar cada dia.")];

/** Inventada e neutra, como os outros textos. */
export function createDemoAnamnesis(customerId: string, at: string): StoredNote {
  const savedAt = parseISO(at).toISOString();
  const doc = node(
    "doc",
    heading("Motivo da procura"),
    paragraph("Quer um espaço para pensar na mudança de trabalho, que vem adiando há alguns meses."),
    heading("Família e rotina"),
    list("Mora com a irmã", "Trabalha durante o dia e estuda à noite", "Desenha nos fins de semana"),
    heading("Atendimentos anteriores"),
    paragraph("Fez análise por um ano, em outra cidade. Guarda boa lembrança."),
  );
  return { appointmentId: customerId, content: { doc }, version: 1, finishedAt: savedAt, savedAt };
}

/** Todas as sessões que aconteceram têm evolução, menos as três mais recentes: uma delas tem só o rascunho. */
export function createDemoNotes(appointments: Appointment[]): {
  notes: StoredNote[];
  noteVersions: DemoNoteVersion[];
} {
  const done = appointments
    .filter(({ status }) => status === SessionStatus.DONE)
    .sort((a, b) => `${b.session_date} ${b.start_time}`.localeCompare(`${a.session_date} ${a.start_time}`));
  const endOf = ({ session_date, start_time }: Appointment, hours = 1) =>
    addHours(parseISO(`${session_date}T${start_time}`), hours).toISOString();
  const doc = (content: NoteNode[]) => ({ doc: node("doc", ...content) });

  // Cada paciente começa em um texto e segue a ordem, para não repetir o da semana anterior.
  const turns = new Map<string, number>();
  const nextText = ({ customer_id }: Appointment) => {
    const turn = turns.get(customer_id) ?? turns.size;
    turns.set(customer_id, turn + 1);
    return turn % TEXTS.length;
  };

  const [, draft, , ...finished] = done;
  const texts = finished.map(nextText);
  const notes: StoredNote[] = finished.map((row, index) => ({
    appointmentId: row.id,
    content: doc(TEXTS[texts[index]!]!),
    version: 1,
    finishedAt: endOf(row),
    savedAt: endOf(row),
  }));
  if (draft) {
    notes.push({ appointmentId: draft.id, content: doc(DRAFT), version: 1, finishedAt: null, savedAt: endOf(draft) });
  }

  // Uma corrigida, para as versões anteriores terem o que mostrar.
  const corrected = texts.indexOf(CORRECTED);
  const row = finished[corrected]!;
  notes[corrected] = { ...notes[corrected]!, version: 2, savedAt: endOf(row, 3) };
  const noteVersions = [
    { appointmentId: row.id, version: 1, savedAt: endOf(row), content: doc(BEFORE_CORRECTION) },
  ];
  return { notes, noteVersions };
}
