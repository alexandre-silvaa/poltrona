import * as yup from "yup";
import { emailCodeSchema } from "@/features/auth/schemas/email-code.schema";
import { checkPassphrase, normalizePassphrase } from "@/shared/vault/crypto/passphrase";
import { normalizeRecoveryCode, parseRecoveryCode } from "@/shared/vault/crypto/recovery-code";

const passphrase = yup
  .string()
  .defined()
  .test("forte", (value, context) => {
    const problem = checkPassphrase(value ?? "");
    return problem ? context.createError({ message: problem }) : true;
  });

const confirmation = yup
  .string()
  .defined()
  .required("Repita a frase")
  .test(
    "igual",
    "A repetição não é igual à frase",
    (value, { parent }) => normalizePassphrase(value) === normalizePassphrase(parent.passphrase ?? ""),
  );

const currentPassphrase = yup.string().defined().required("Informe a frase");

/** Só para confirmar que é o dono, com o cofre já aberto. */
export const confirmPassphraseSchema = yup.object({ passphrase: currentPassphrase }).required();

export const openSchema = yup
  .object({ passphrase: currentPassphrase, authorizeDevice: yup.boolean().defined() })
  .required();

export const newPassphraseSchema = yup.object({ passphrase, confirmation }).required();

export const changePassphraseSchema = yup
  .object({ current: currentPassphrase, passphrase, confirmation })
  .required();

export const recoverSchema = yup
  .object({
    code: yup
      .string()
      .defined()
      .test("codigo", "O código está incompleto ou tem uma letra trocada", (value) =>
        Boolean(parseRecoveryCode(value ?? "")),
      ),
    passphrase,
    confirmation,
  })
  .required();

export const deviceRecoverSchema = yup
  .object({ code: emailCodeSchema, passphrase, confirmation })
  .required();

/** Pede duas partes do código, para ter certeza de que ele foi guardado. */
export function codeCheckSchema(code: string, [first, second]: readonly [number, number]) {
  const groups = code.split("-");
  const part = (index: number) =>
    yup
      .string()
      .defined()
      .test(
        "parte",
        `Não confere com a parte ${index + 1} do código`,
        (value) => normalizeRecoveryCode(value ?? "") === groups[index],
      );
  return yup.object({ first: part(first), second: part(second) }).required();
}

export type ConfirmPassphraseFormData = yup.InferType<typeof confirmPassphraseSchema>;
export type OpenFormData = yup.InferType<typeof openSchema>;
export type NewPassphraseFormData = yup.InferType<typeof newPassphraseSchema>;
export type ChangePassphraseFormData = yup.InferType<typeof changePassphraseSchema>;
export type RecoverFormData = yup.InferType<typeof recoverSchema>;
export type DeviceRecoverFormData = yup.InferType<typeof deviceRecoverSchema>;
export type CodeCheckFormData = yup.InferType<ReturnType<typeof codeCheckSchema>>;
