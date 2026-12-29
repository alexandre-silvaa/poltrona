const STORAGE_KEY = "poltrona-idle-minutes";
const DEFAULT_MINUTES = 15;

export const IDLE_MINUTES_OPTIONS = [5, 15, 30, 60];

export function parseIdleMinutes(value: string | null): number {
  const minutes = Number(value);
  return IDLE_MINUTES_OPTIONS.includes(minutes) ? minutes : DEFAULT_MINUTES;
}

/** Preferência deste navegador. Um computador de consultório pode pedir menos tempo. */
export const getIdleMinutes = () => parseIdleMinutes(localStorage.getItem(STORAGE_KEY));

export const setIdleMinutes = (minutes: number) => localStorage.setItem(STORAGE_KEY, String(minutes));
