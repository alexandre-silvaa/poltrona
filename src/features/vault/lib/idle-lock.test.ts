import { describe, expect, it, vi } from "vitest";
import { createIdleLock } from "./idle-lock";

const MINUTE = 60_000;

function setup(storage = new Map<string, string>()) {
  let now = 1_000_000_000;
  const onExpire = vi.fn();
  const idle = createIdleLock({
    minutes: () => 15,
    now: () => now,
    storage: { getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => void storage.set(key, value) },
    onExpire,
  });
  return { idle, onExpire, storage, pass: (minutes: number) => (now += minutes * MINUTE) };
}

describe("trancar por falta de uso", () => {
  it("tranca depois do prazo, não antes", () => {
    const { idle, onExpire, pass } = setup();
    pass(14.9);
    idle.check();
    expect(onExpire).not.toHaveBeenCalled();
    pass(0.2);
    idle.check();
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("usar renova o prazo", () => {
    const { idle, onExpire, pass } = setup();
    pass(14);
    idle.activity();
    pass(14);
    idle.check();
    expect(onExpire).not.toHaveBeenCalled();
  });

  it("mexer no mouse depois de o computador dormir tranca, não renova", () => {
    const { idle, onExpire, pass } = setup();
    pass(300);
    idle.activity();
    expect(onExpire).toHaveBeenCalledOnce();
  });

  it("uso em outra aba conta", () => {
    const storage = new Map<string, string>();
    const { idle, onExpire, pass } = setup(storage);
    pass(14);
    const [key] = [...storage.keys()];
    storage.set(key!, String(1_000_000_000 + 14 * MINUTE));
    pass(14);
    idle.check();
    expect(onExpire).not.toHaveBeenCalled();
  });

  it("funciona se o navegador não guardar nada", () => {
    let now = 0;
    const onExpire = vi.fn();
    const fail = () => {
      throw new Error("bloqueado");
    };
    const idle = createIdleLock({
      minutes: () => 15,
      now: () => now,
      storage: { getItem: fail, setItem: fail },
      onExpire,
    });
    now = 14 * MINUTE;
    idle.activity();
    now = 28 * MINUTE;
    idle.check();
    expect(onExpire).not.toHaveBeenCalled();
    now = 30 * MINUTE;
    idle.check();
    expect(onExpire).toHaveBeenCalledOnce();
  });
});
