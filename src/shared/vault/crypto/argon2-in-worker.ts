import type { Argon2idInput } from "./argon2id";
import type { Bytes } from "./encoding";

/** Calcula fora da linha principal, para a tela não travar. O worker some ao terminar e devolve a memória. */
export function argon2idInWorker(input: Argon2idInput): Promise<Bytes> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./argon2.worker.ts", import.meta.url), { type: "module" });
    const fail = () => {
      worker.terminate();
      reject(new Error("Não foi possível abrir o cofre neste aparelho. Feche outras abas, recarregue a página e tente de novo."));
    };

    worker.onmessage = ({ data }: MessageEvent<{ result: Bytes | null }>) => {
      if (!data.result) return fail();
      worker.terminate();
      resolve(data.result);
    };
    worker.onerror = fail;
    worker.postMessage(input);
  });
}
