import type { DemoStore } from "@/features/demo/demo.store";
import { NoteChangedError } from "@/features/session-notes/lib/note-changed-error";
import type { AnamnesisRepository } from "./anamnesis.repository";

/** Repete as regras do banco: uma por paciente, com a versão que sobe sozinha. */
export function createDemoAnamnesisRepository(store: DemoStore): AnamnesisRepository {
  const find = (customerId: string) => store.anamneses.find((row) => row.appointmentId === customerId);

  return {
    get: async (customerId) => structuredClone(find(customerId) ?? null),

    async save({ appointmentId, content, baseVersion, finish }) {
      const now = new Date().toISOString();
      const current = find(appointmentId);
      if ((current?.version ?? null) !== baseVersion) throw new NoteChangedError(structuredClone(current ?? null));

      const saved = {
        version: (current?.version ?? 0) + 1,
        finishedAt: current?.finishedAt ?? (finish ? now : null),
        savedAt: now,
      };
      const next = { appointmentId, content: structuredClone(content), ...saved };
      if (current) Object.assign(current, next);
      else store.anamneses.push(next);
      return saved;
    },
  };
}
