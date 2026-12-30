import { describe, expect, it } from "vitest";
import type { ProfessionalProfile } from "../types/profile.types";
import { signatureOf } from "./signature";

const profile: ProfessionalProfile = {
  name: "Clara Exemplo",
  document: null,
  practice: "PSYCHOLOGY",
  psychologyTitle: "Psicóloga",
  crp: "06/12345",
  isCrpActive: true,
  otherTitle: "Terapeuta ocupacional",
  otherRegistration: "Crefito 3/1234",
  serviceName: "Sessão",
};

describe("assinatura", () => {
  it("psicologia com CRP ativo mostra título e registro", () => {
    expect(signatureOf(profile)).toEqual({
      name: "Clara Exemplo",
      title: "Psicóloga",
      registration: "CRP 06/12345",
    });
  });

  it.each([
    ["inativo", { isCrpActive: false }],
    ["sem número", { crp: null }],
  ])("com CRP %s, não mostra título nem registro de psicologia", (_, change) => {
    expect(signatureOf({ ...profile, ...change })).toEqual({
      name: "Clara Exemplo",
      title: null,
      registration: null,
    });
  });

  it("psicanálise mostra o registro da pessoa, e nunca o CRP que ficou guardado", () => {
    expect(signatureOf({ ...profile, practice: "PSYCHOANALYSIS" })).toEqual({
      name: "Clara Exemplo",
      title: "Psicanalista",
      registration: null,
    });
  });

  it("psicanálise com registro próprio", () => {
    const analyst = { ...profile, practice: "PSYCHOANALYSIS", psychoanalysisRegistration: "Registro 1234/SP" } as const;
    expect(signatureOf(analyst)).toMatchObject({ title: "Psicanalista", registration: "Registro 1234/SP" });
  });

  it("outra atuação mostra o que a pessoa escreveu", () => {
    const other = { ...profile, practice: "OTHER" } as const;
    expect(signatureOf(other)).toMatchObject({
      title: "Terapeuta ocupacional",
      registration: "Crefito 3/1234",
    });
    expect(signatureOf({ ...other, otherRegistration: null }).registration).toBeNull();
  });
});
