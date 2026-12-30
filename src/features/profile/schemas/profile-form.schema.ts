import * as yup from "yup";
import { isCnpj, isCpf } from "@/shared/utils/document";
import { PRACTICES } from "../types/profile.types";

const optionalText = yup.string().trim().optional().default("");

/** Só quem assina com o CRP precisa dele. */
const withActiveCrp = {
  is: (practice: string, crpStatus: string) => practice === "PSYCHOLOGY" && crpStatus === "ACTIVE",
};

export const profileFormSchema = yup
  .object({
    name: yup
      .string()
      .trim()
      .required("Informe o seu nome")
      .min(3, "O nome deve ter no mínimo 3 caracteres"),
    document: optionalText.test(
      "documento",
      "Confira o CPF ou CNPJ: os números não batem",
      (value) => !value || isCpf(value) || isCnpj(value),
    ),
    practice: yup.string().oneOf(PRACTICES).defined(),
    crpStatus: yup
      .string()
      .oneOf(["ACTIVE", "INACTIVE"] as const)
      .defined(),
    psychologyTitle: optionalText.when(["practice", "crpStatus"], {
      ...withActiveCrp,
      then: (schema) => schema.required("Escolha como você assina"),
    }),
    crp: optionalText.when(["practice", "crpStatus"], {
      ...withActiveCrp,
      then: (schema) =>
        schema.required("Informe o número do CRP").matches(/\d/, "Informe o número do CRP"),
    }),
    otherTitle: optionalText.when("practice", {
      is: "OTHER",
      then: (schema) => schema.required("Informe como você assina"),
    }),
    otherRegistration: optionalText,
    psychoanalysisRegistration: optionalText,
    serviceName: yup.string().trim().required("Informe o nome do atendimento"),
    city: optionalText,
    /** PNG como `data:`, já reduzido por `readLogo`. */
    logo: optionalText,
  })
  .required();

export type ProfileFormData = yup.InferType<typeof profileFormSchema>;
