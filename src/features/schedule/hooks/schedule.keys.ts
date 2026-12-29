export const scheduleKeys = {
  all: ["schedule"] as const,
  sessions: (from: string, to: string, customerId?: string) =>
    [...scheduleKeys.all, "sessions", { from, to, customerId }] as const,
  slots: (customerId: string) => [...scheduleKeys.all, "slots", customerId] as const,
};
