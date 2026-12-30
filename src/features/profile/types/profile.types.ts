export const PRACTICES = ["PSYCHOANALYSIS", "PSYCHOLOGY", "OTHER"] as const;
export type Practice = (typeof PRACTICES)[number];

/**
 * Quem atende. No banco, vai tudo cifrado em `sealed`.
 *
 * Os campos das outras atuações ficam guardados: trocar e voltar atrás não
 * obriga a digitar de novo. Quem decide o que aparece é `signatureOf`.
 */
export type ProfessionalProfile = {
  name: string;
  /** CPF ou CNPJ, sem pontuação. */
  document: string | null;
  practice: Practice;
  /** "Psicóloga" ou "Psicólogo", escolhido pela pessoa. */
  psychologyTitle: string | null;
  /** Só o número, sem a sigla: "06/12345". */
  crp: string | null;
  isCrpActive: boolean;
  otherTitle: string | null;
  otherRegistration: string | null;
  /** Como o atendimento é chamado: "Sessão de psicanálise". */
  serviceName: string;
};

/** `content` nulo: existe um perfil, mas ele não abre com a chave do cofre. */
export type StoredProfile = { content: ProfessionalProfile | null };
