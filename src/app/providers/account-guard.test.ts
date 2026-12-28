import { describe, expect, it, vi } from "vitest";
import { createAccountGuard } from "./account-guard";

function setup() {
  const onLeave = vi.fn();
  return { onLeave, guard: createAccountGuard(onLeave) };
}

describe("createAccountGuard", () => {
  it("deixa abrir a página e entrar em uma conta", () => {
    const { guard, onLeave } = setup();

    expect(guard(null)).toBe(true);
    expect(guard("ana")).toBe(true);
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("não interrompe quem continua na mesma conta", () => {
    const { guard, onLeave } = setup();
    guard("ana");

    expect(guard("ana")).toBe(true);
    expect(onLeave).not.toHaveBeenCalled();
  });

  it("limpa a página quando a pessoa sai", () => {
    const { guard, onLeave } = setup();
    guard("ana");

    expect(guard(null)).toBe(false);
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("limpa a página quando a conta muda sem passar pela saída", () => {
    const { guard, onLeave } = setup();
    guard("ana");

    expect(guard("bia")).toBe(false);
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it("não aceita mais nenhuma sessão depois de sair, até recarregar", () => {
    const { guard, onLeave } = setup();
    guard("ana");
    guard(null);

    expect(guard("bia")).toBe(false);
    expect(onLeave).toHaveBeenCalledOnce();
  });
});
