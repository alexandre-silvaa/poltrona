const STORAGE_KEY = "poltrona-demo";

/**
 * Demonstração: pacientes inventados, guardados só na memória desta aba.
 * É decidida uma vez, quando a página carrega; por isso entrar e sair recarregam.
 */
export const isDemo = sessionStorage.getItem(STORAGE_KEY) === "1";

export function enterDemo() {
  sessionStorage.setItem(STORAGE_KEY, "1");
  window.location.replace("/");
}

export function exitDemo() {
  sessionStorage.removeItem(STORAGE_KEY);
  window.location.replace("/login");
}
