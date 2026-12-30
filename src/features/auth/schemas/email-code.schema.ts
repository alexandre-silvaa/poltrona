import * as yup from "yup";

/** Intervalo mínimo do Supabase entre dois e-mails para a mesma conta. */
export const RESEND_SECONDS = 60;

export const emailCodeSchema = yup
  .string()
  .transform((value: unknown) => (typeof value === "string" ? value.replace(/\s/g, "") : value))
  .required("Informe o código do e-mail")
  // O tamanho do código é configurável no Supabase.
  .matches(/^\d{6,10}$/, "O código tem só números, como no e-mail")
  .defined();
