import type { Practice } from "../types/profile.types";

export const PRACTICE_LABELS: Record<Practice, string> = {
  PSYCHOANALYSIS: "Psicanálise",
  PSYCHOLOGY: "Psicologia",
  OTHER: "Outra",
};

/** Sugestão para o nome do atendimento. A pessoa pode escrever outro. */
export const SERVICE_NAMES: Record<Practice, string> = {
  PSYCHOANALYSIS: "Sessão de psicanálise",
  PSYCHOLOGY: "Sessão de psicoterapia",
  OTHER: "Sessão",
};

/** Ainda é uma sugestão (ou está vazio): pode mudar junto com a atuação. */
export const isSuggestedServiceName = (value: string) =>
  !value.trim() || Object.values(SERVICE_NAMES).includes(value.trim());
