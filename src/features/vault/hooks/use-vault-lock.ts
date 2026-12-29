import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { vault } from "@/shared/vault/vault-session";
import { forgetOpenedData } from "../lib/forget-opened-data";
import { createIdleLock } from "../lib/idle-lock";
import { getIdleMinutes } from "../lib/idle-minutes";

const CHECK_EVERY_MS = 10_000;
const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

/**
 * Enquanto o cofre está aberto: tranca por falta de uso e junto com as outras
 * abas. Ao trancar, apaga o que já tinha sido aberto.
 */
export function useVaultLock() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const channel = new BroadcastChannel("poltrona-vault");
    channel.onmessage = () => vault.lock();
    const stopListening = vault.subscribe(() => {
      if (!vault.isOpen()) channel.postMessage("lock");
    });

    const idle = createIdleLock({ minutes: getIdleMinutes, onExpire: vault.lock });
    const timer = setInterval(idle.check, CHECK_EVERY_MS);
    let lastActivity = 0;
    const onActivity = () => {
      // O mouse dispara dezenas de eventos por segundo; um por segundo basta.
      if (Date.now() - lastActivity < 1000) return;
      lastActivity = Date.now();
      idle.activity();
    };

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, onActivity, { passive: true, capture: true });
    }
    // Computador que dormiu, ou aba que voltou do histórico: confere na hora.
    document.addEventListener("visibilitychange", idle.check);
    window.addEventListener("focus", idle.check);
    window.addEventListener("pageshow", idle.check);

    return () => {
      clearInterval(timer);
      stopListening();
      channel.close();
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, onActivity, { capture: true });
      }
      document.removeEventListener("visibilitychange", idle.check);
      window.removeEventListener("focus", idle.check);
      window.removeEventListener("pageshow", idle.check);
      forgetOpenedData(queryClient);
      toast.dismiss();
    };
  }, [queryClient]);
}
