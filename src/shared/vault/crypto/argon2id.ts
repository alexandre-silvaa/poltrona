import { argon2id as hash } from "hash-wasm";
import type { Bytes } from "./encoding";

export type Argon2idInput = {
  password: string;
  salt: Bytes;
  memoryKiB: number;
  iterations: number;
};

/** Transforma a frase em 32 bytes, de propósito devagar e usando muita memória. */
export async function argon2id({ password, salt, memoryKiB, iterations }: Argon2idInput): Promise<Bytes> {
  const result = await hash({
    password,
    salt,
    memorySize: memoryKiB,
    iterations,
    parallelism: 1,
    hashLength: 32,
    outputType: "binary",
  });
  return new Uint8Array(result);
}
