import { isDemo } from "@/shared/demo/demo-mode";
import { vault } from "@/shared/vault/vault-session";
import { createLocalNoteCopies, type LocalNoteCopies } from "./create-local-note-copies";

/** A demonstração não usa o armazenamento do navegador, e lá toda gravação dá certo. */
export const NO_COPIES: LocalNoteCopies = {
  seal: async () => "",
  write: () => true,
  drop: () => undefined,
  read: async () => null,
  ids: () => [],
};

export const localNoteCopies: LocalNoteCopies = isDemo
  ? NO_COPIES
  : createLocalNoteCopies(vault, () => window.localStorage);
