/**
 * Uma parte do site não chegou. Quase sempre é uma aba aberta desde antes de uma
 * atualização: ela pede um arquivo da versão anterior, que não existe mais.
 */
export class PartNotLoadedError extends Error {
  readonly code: "new_version" | "offline";

  constructor(isOnline = navigator.onLine) {
    const code = isOnline ? "new_version" : "offline";
    super(code);
    this.name = "PartNotLoadedError";
    this.code = code;
  }
}

/** Para todo `import()` feito no meio do uso. */
export async function loadPart<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch {
    throw new PartNotLoadedError();
  }
}
