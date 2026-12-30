import { useEffect, useState } from "react";
import { format } from "date-fns";
import { toMinutes } from "../lib/day-layout";

const REFRESH_MS = 30_000;

/** Hora atual, que anda sozinha: a tela pode ficar aberta o dia inteiro. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  return { today: format(now, "yyyy-MM-dd"), minutes: toMinutes(format(now, "HH:mm")) };
}

export type Now = ReturnType<typeof useNow>;
