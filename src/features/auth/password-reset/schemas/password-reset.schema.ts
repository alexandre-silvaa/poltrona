import * as yup from "yup";
import { emailCodeSchema } from "../../schemas/email-code.schema";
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
    code: emailCodeSchema,
    password: passwordSchema,
    confirmPassword: passwordConfirmationSchema,
  })
  .required();

export type RequestCodeFormData = yup.InferType<typeof requestCodeSchema>;
export type NewPasswordFormData = yup.InferType<typeof newPasswordSchema>;
