import { SessionStatus } from "@/shared/types/domain.enums";
import type { Session } from "../types/schedule.types";

const SESSION_MINUTES = 60;
const FIRST_HOUR = 8;
const LAST_HOUR = 20;

export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours! * 60 + minutes!;
}

/** Toda sessão dura 1 hora. */
export const overlaps = (a: string, b: string) => Math.abs(toMinutes(a) - toMinutes(b)) < SESSION_MINUTES;

/** `now` em minutos do dia. */
export function isHappening({ startTime, status }: Pick<Session, "startTime" | "status">, now: number) {
  const start = toMinutes(startTime);
  return status !== SessionStatus.CANCELED && now >= start && now < start + SESSION_MINUTES;
}

type Timed = Pick<Session, "key" | "startTime">;
export type PlacedSession<T> = { session: T; lane: number; lanes: number };

/** Sessões que dividem horário ficam lado a lado. Espera a lista em ordem de hora. */
export function placeSessions<T extends Timed>(sessions: T[]): PlacedSession<T>[] {
  const placed: PlacedSession<T>[] = [];
  let group: PlacedSession<T>[] = [];
  /** Hora em que cada coluna do grupo fica livre. */
  let freeAt: number[] = [];

  const closeGroup = () => {
    for (const item of group) item.lanes = freeAt.length;
    placed.push(...group);
    group = [];
    freeAt = [];
  };

  for (const session of sessions) {
    const start = toMinutes(session.startTime);
    if (freeAt.every((free) => free <= start)) closeGroup();
    const free = freeAt.findIndex((minutes) => minutes <= start);
    const lane = free === -1 ? freeAt.length : free;
    freeAt[lane] = start + SESSION_MINUTES;
    group.push({ session, lane, lanes: 1 });
  }
  closeGroup();
  return placed;
}

/** Primeira e última hora da grade: das 8h às 20h, e mais se houver sessão fora disso. */
export function hoursShown(sessions: Timed[]): [first: number, last: number] {
  const starts = sessions.map(({ startTime }) => toMinutes(startTime));
  return [
    Math.min(FIRST_HOUR, ...starts.map((start) => Math.floor(start / 60))),
    Math.max(LAST_HOUR, ...starts.map((start) => Math.ceil((start + SESSION_MINUTES) / 60))),
  ];
}
