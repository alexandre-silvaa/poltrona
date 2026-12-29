/** "1 paciente", "12 pacientes" */
export const countOf = (total: number, one: string, many: string) =>
  `${total} ${total === 1 ? one : many}`;
