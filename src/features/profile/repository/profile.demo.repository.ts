import type { DemoStore } from "@/features/demo/demo.store";
import type { ProfileRepository } from "./profile.repository";

export function createDemoProfileRepository(store: DemoStore): ProfileRepository {
  return {
    get: async () => ({ content: { ...store.profile } }),
    async save(profile) {
      store.profile = { ...profile };
    },
  };
}
