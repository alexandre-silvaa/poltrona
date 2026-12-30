export const notePath = (customerId: string, appointmentId: string) =>
  `/customers/${customerId}/sessions/${appointmentId}`;

export const notesTabPath = (customerId: string) => `/customers/${customerId}?aba=evolucoes`;
