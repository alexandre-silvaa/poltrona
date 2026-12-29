const STORAGE_KEY = "poltrona-last-activity";
const MINUTE = 60_000;

type IdleLockOptions = {
  minutes: () => number;
  onExpire: () => void;
  now?: () => number;
  storage?: Pick<Storage, "getItem" | "setItem">;
};

/**
 * Tranca depois de um tempo sem uso. Compara horários em vez de contar o tempo:
 * um cronômetro para quando o computador dorme. O último uso fica no navegador,
 * para uma aba saber que a outra está em uso.
 */
export function createIdleLock({
  minutes,
  onExpire,
  now = Date.now,
  storage = localStorage,
}: IdleLockOptions) {
  let last = now();

  const save = () => {
    last = now();
    try {
      storage.setItem(STORAGE_KEY, String(last));
    } catch {
      // Navegador sem armazenamento: cada aba conta só o próprio uso.
    }
  };

  const lastActivity = () => {
    try {
      return Math.max(last, Number(storage.getItem(STORAGE_KEY)) || 0);
    } catch {
      return last;
    }
  };

  const hasExpired = () => now() - lastActivity() > minutes() * MINUTE;

  save();

  return {
    check: () => {
      if (hasExpired()) onExpire();
    },
    /** Um uso depois do prazo tranca, e não renova: pode ser outra pessoa. */
    activity: () => {
      if (hasExpired()) onExpire();
      else save();
    },
  };
}
