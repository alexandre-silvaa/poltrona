import * as yup from "yup";
import { isDay } from "../lib/week";

const date = yup
  .string()
  .required("Informe o dia")
  .test("day", "Data inválida", (value) => isDay(value));
const startTime = yup.string().required("Escolha a hora");

export const newSessionSchema = yup
  .object({
    customerId: yup.string().required("Selecione o paciente"),
    date,
    startTime,
    repeats: yup.boolean().default(false),
  })
  .required();

export type NewSessionFormData = yup.InferType<typeof newSessionSchema>;

export const changeTimeSchema = yup
  .object({
    date,
    startTime,
    /** Muda também as próximas do horário fixo. */
    isForAll: yup.boolean().default(false),
  })
  .required();

export type ChangeTimeFormData = yup.InferType<typeof changeTimeSchema>;

export const endSlotSchema = yup.object({ lastDate: date }).required();

export type EndSlotFormData = yup.InferType<typeof endSlotSchema>;
