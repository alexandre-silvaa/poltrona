/**
 * Impede que os dados de uma conta sobrem na memória para a próxima.
 *
 * O banco isola as contas, mas o que já foi carregado fica no cache da página.
 * Ao sair ou trocar de conta, `onLeave` deve recarregar tudo. A função devolvida
 * recebe a conta de cada sessão nova e responde se a página pode usá-la.
 */
export function createAccountGuard(onLeave: () => void) {
  let current: string | null = null;
  let hasLeft = false;

  return (userId: string | null) => {
    if (hasLeft) return false;

    if (current !== null && current !== userId) {
      hasLeft = true;
      onLeave();
      return false;
    }

    current = userId;
    return true;
  };
}
