import { createLocalNoteCopies } from "@/features/session-notes/repository/create-local-note-copies";
import { NO_COPIES } from "@/features/session-notes/repository/local-note-copies";
import { isDemo } from "@/shared/demo/demo-mode";
import { vault } from "@/shared/vault/vault-session";

/** Anamneses que o servidor ainda não confirmou, separadas das evoluções. */
export const localAnamnesisCopies = isDemo
  ? NO_COPIES
  : createLocalNoteCopies(vault, () => window.localStorage, {
      prefix: "poltrona-anamnese:",
      table: "customer_anamnesis_copy",
    });
