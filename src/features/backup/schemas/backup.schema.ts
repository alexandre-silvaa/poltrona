import * as yup from "yup";
import { parseRecoveryCode } from "@/shared/vault/crypto/recovery-code";

const MAX_BYTES = 50 * 1024 * 1024;

export const downloadBackupSchema = yup
  .object({ passphrase: yup.string().defined().required("Informe a frase") })
  .required();

export const openBackupSchema = yup
  .object({
    files: yup
      .mixed<ArrayLike<File>>()
      .defined()
      .nullable()
      .test("arquivo", "Escolha o arquivo da cópia", (files) => files?.length === 1)
      .test(
        "tamanho",
        "Este arquivo é grande demais para ser uma cópia",
        (files) => (files?.[0]?.size ?? 0) <= MAX_BYTES,
      ),
    kind: yup
      .string()
      .oneOf(["passphrase", "code"] as const)
      .defined(),
    secret: yup
      .string()
      .defined()
      .test("segredo", (value, { parent, createError }) => {
        if (parent.kind === "passphrase") return value ? true : createError({ message: "Informe a frase" });
        return parseRecoveryCode(value)
          ? true
          : createError({ message: "O código está incompleto ou tem uma letra trocada" });
      }),
  })
  .required();

export type DownloadBackupFormData = yup.InferType<typeof downloadBackupSchema>;
export type OpenBackupFormData = yup.InferType<typeof openBackupSchema>;
