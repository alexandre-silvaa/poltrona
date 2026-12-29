import { argon2id, type Argon2idInput } from "./argon2id";

self.onmessage = async ({ data }: MessageEvent<Argon2idInput>) => {
  try {
    self.postMessage({ result: await argon2id(data) });
  } catch {
    self.postMessage({ result: null });
  }
};
