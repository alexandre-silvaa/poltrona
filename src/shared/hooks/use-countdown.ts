import { useCallback, useEffect, useState } from "react";

/** Segundos que faltam, de um em um até zero. */
export function useCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  return { secondsLeft, start: useCallback((seconds: number) => setSecondsLeft(seconds), []) };
}
