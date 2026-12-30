import { formatDocument, normalizeDocument } from "@/shared/utils/document";
import { SERVICE_NAMES } from "../constants/practice.labels";
import type { ProfileFormData } from "../schemas/profile-form.schema";
import type { ProfessionalProfile } from "../types/profile.types";

/** Sem perfil ainda, começa com o nome do cadastro. */
export const toFormValues = (profile: ProfessionalProfile | null, accountName: string): ProfileFormData => ({
  name: profile?.name ?? accountName,
  document: formatDocument(profile?.document ?? ""),
  practice: profile?.practice ?? "PSYCHOANALYSIS",
  crpStatus: profile && !profile.isCrpActive ? "INACTIVE" : "ACTIVE",
  psychologyTitle: profile?.psychologyTitle ?? "",
  crp: profile?.crp ?? "",
  otherTitle: profile?.otherTitle ?? "",
  otherRegistration: profile?.otherRegistration ?? "",
  psychoanalysisRegistration: profile?.psychoanalysisRegistration ?? "",
  serviceName: profile?.serviceName ?? SERVICE_NAMES.PSYCHOANALYSIS,
  city: profile?.city ?? "",
  logo: profile?.logo ?? "",
});

export const toProfile = (data: ProfileFormData): ProfessionalProfile => ({
  name: data.name,
  document: normalizeDocument(data.document) || null,
  practice: data.practice,
  psychologyTitle: data.psychologyTitle || null,
  // A sigla é posta na assinatura; aqui, "CRP 06/12345" sairia repetido.
  crp: data.crp.replace(/^\s*crp\s*/i, "").trim() || null,
  isCrpActive: data.crpStatus === "ACTIVE",
  otherTitle: data.otherTitle || null,
  otherRegistration: data.otherRegistration || null,
  psychoanalysisRegistration: data.psychoanalysisRegistration || null,
  serviceName: data.serviceName,
  city: data.city || null,
  logo: data.logo || null,
});
