import type { SessionStatus } from "@/shared/types/domain.enums";

export const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  SCHEDULED: "Marcada",
  DONE: "Aconteceu",
  MISSED: "Faltou",
  CANCELED: "Desmarcada",
  DELETED: "Excluída",
};

/** Das 6h às 23h, de meia em meia hora. */
export const START_TIMES = Array.from({ length: 35 }, (_, index) => {
  const minutes = 6 * 60 + index * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 === 0 ? "00" : "30"}`;
});
