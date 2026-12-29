import * as yup from "yup";
import { passwordConfirmationSchema, passwordSchema } from "../../schemas/password.schema";

export const requestCodeSchema = yup
  .object({
    email: yup
      .string()
      .trim()
      .required("O e-mail é obrigatório")
      .email("Informe um e-mail válido")
      .defined(),
  })
  .required();

export const newPasswordSchema = yup
  .object({
    code: yup
      .string()
      .transform((value: unknown) => (typeof value === "string" ? value.replace(/\s/g, "") : value))
      .required("Informe o código do e-mail")
      // O tamanho do código é configurável no Supabase.
      .matches(/^\d{6,10}$/, "O código tem só números, como no e-mail")
      .defined(),
    password: passwordSchema,
    confirmPassword: passwordConfirmationSchema,
  })
  .required();

export type RequestCodeFormData = yup.InferType<typeof requestCodeSchema>;
export type NewPasswordFormData = yup.InferType<typeof newPasswordSchema>;
