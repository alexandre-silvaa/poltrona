import * as yup from "yup";
import { passwordConfirmationSchema, passwordSchema } from "../../schemas/password.schema";

export const signUpSchema = yup
  .object({
    name: yup
      .string()
      .trim()
      .required("O nome é obrigatório")
      .min(3, "O nome deve ter no mínimo 3 caracteres")
      .defined(),
    email: yup
      .string()
      .trim()
      .required("O e-mail é obrigatório")
      .email("Informe um e-mail válido")
      .defined(),
    password: passwordSchema,
    confirmPassword: passwordConfirmationSchema,
  })
  .required();

export type SignUpFormData = yup.InferType<typeof signUpSchema>;
