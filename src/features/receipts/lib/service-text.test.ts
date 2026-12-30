import { describe, expect, it } from "vitest";
import { serviceText, wereHeld } from "./service-text";

describe("descrição do atendimento", () => {
  it.each([
    ["Atendimento psicanalítico online", 1, "um atendimento psicanalítico online"],
    ["Atendimento psicanalítico online", 2, "dois atendimentos psicanalíticos online"],
    ["Sessão de psicanálise", 1, "uma sessão de psicanálise"],
    ["Sessão de psicanálise", 4, "quatro sessões de psicanálise"],
    ["Consulta individual", 2, "duas consultas individuais"],
    ["Análise", 2, "duas análises"],
    ["Sessão", 0, "sessões"],
  ])("%s, %i", (name, count, text) => {
    expect(serviceText(name, count)).toBe(text);
  });

  it("concorda 'realizado' com o atendimento", () => {
    expect(wereHeld("um atendimento psicanalítico online", 1)).toBe("realizado");
    expect(wereHeld("dois atendimentos psicanalíticos online", 2)).toBe("realizados");
    expect(wereHeld("uma sessão de psicanálise", 1)).toBe("realizada");
    expect(wereHeld("quatro sessões de psicanálise", 4)).toBe("realizadas");
  });
});
