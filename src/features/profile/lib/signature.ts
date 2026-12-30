import type { ProfessionalProfile } from "../types/profile.types";

export type Signature = { name: string; title: string | null; registration: string | null };

/**
 * Como a pessoa assina. Sem CRP ativo, não sai o registro nem o título de
 * psicologia: exercer a profissão exige inscrição ativa.
 */
export function signatureOf(profile: ProfessionalProfile): Signature {
  const { name, practice } = profile;
  if (practice === "PSYCHOANALYSIS") {
    return { name, title: "Psicanalista", registration: profile.psychoanalysisRegistration ?? null };
  }
  if (practice === "OTHER") {
    return { name, title: profile.otherTitle, registration: profile.otherRegistration };
  }
  if (!profile.isCrpActive || !profile.crp) return { name, title: null, registration: null };
  return { name, title: profile.psychologyTitle, registration: `CRP ${profile.crp}` };
}
