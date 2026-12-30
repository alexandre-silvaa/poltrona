export const anamnesisKeys = {
  all: ["anamnesis"] as const,
  saved: (customerId: string) => [...anamnesisKeys.all, "saved", customerId] as const,
  opened: (customerId: string) => ["anamnesis-opened", customerId] as const,
};
