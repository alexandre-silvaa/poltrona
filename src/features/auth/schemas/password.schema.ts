import * as yup from "yup";

export const PASSWORD_HINT = "Pelo menos 8 caracteres, com maiúscula, minúscula, número e símbolo.";

/** Regra para criar ou trocar a senha da conta. */
export const passwordSchema = yup
  .string()
  .required("A senha é obrigatória")
  .min(8, "A senha deve ter no mínimo 8 caracteres")
  .matches(/[a-z]/, "Inclua pelo menos uma letra minúscula")
  .matches(/[A-Z]/, "Inclua pelo menos uma letra maiúscula")
  .matches(/\d/, "Inclua pelo menos um número")
  .matches(/[^A-Za-z0-9]/, "Inclua pelo menos um caractere especial")
  .defined();

/** Repetição do campo `password` do mesmo formulário. */
export const passwordConfirmationSchema = yup
  .string()
  .required("A confirmação de senha é obrigatória")
  .oneOf([yup.ref("password")], "As senhas devem ser iguais")
  .defined();
