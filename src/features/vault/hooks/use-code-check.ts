import { useMemo, useState } from "react";
import { yupResolver } from "@hookform/resolvers/yup";
import { useForm } from "react-hook-form";
import { codeCheckSchema, type CodeCheckFormData } from "../schemas/vault.schema";

const GROUPS = 7;

function pickTwoGroups(): [number, number] {
  const first = Math.floor(Math.random() * (GROUPS - 1));
  const second = first + 1 + Math.floor(Math.random() * (GROUPS - 1 - first));
  return [first, second];
}

/** Conferência de que o código foi mesmo guardado: pede duas partes sorteadas. */
export function useCodeCheck(code: string) {
  const [positions] = useState(pickTwoGroups);
  const schema = useMemo(() => codeCheckSchema(code, positions), [code, positions]);
  const form = useForm<CodeCheckFormData>({
    resolver: yupResolver(schema),
    defaultValues: { first: "", second: "" },
  });
  return { form, positions };
}
