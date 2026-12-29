import { describe, expect, it } from "vitest";
import { argon2id } from "./argon2id";
import { formatRecoveryCode } from "./recovery-code";
import { generateDataKey, importDataKey, openRecord } from "./sealed-record";
import { toBase64Url } from "./encoding";
import {
  unwrapWithPassphrase,
  unwrapWithRecoveryCode,
  wrapWithPassphrase,
  wrapWithRecoveryCode,
  type PassphraseWrap,
  type RecoveryWrap,
} from "./wrapped-key";

const OWNER = "conta-1";
const phrase = "abacate abaixo abalar abater abduzir";
const code = formatRecoveryCode(Uint8Array.from({ length: 16 }, (_, index) => index));

describe("Argon2id", () => {
  it("dá o resultado do teste da implementação de referência", async () => {
    const hash = await argon2id({
      password: "password",
      salt: new TextEncoder().encode("somesalt"),
      memoryKiB: 65536,
      iterations: 2,
    });
    expect([...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("")).toBe(
      "09316115d5cf24ed5a15a31a3ba326e5cf32edc24702987c02b6566f61913cf7",
    );
  });
});

describe("cópias da chave", () => {
  it("abre com a frase, sem ligar para maiúsculas e espaços", async () => {
    const raw = generateDataKey();
    const wrapped = await wrapWithPassphrase(raw, phrase, OWNER, argon2id);

    expect(wrapped.kdf).toMatchObject({ name: "argon2id", memoryKiB: 65536, iterations: 3 });
    expect(JSON.stringify(wrapped)).not.toContain(toBase64Url(raw));
    expect(
      await unwrapWithPassphrase(wrapped, " Abacate abaixo  abalar abater abduzir", OWNER, argon2id),
    ).toEqual(raw);
  });

  it("não abre com outra frase nem em outra conta", async () => {
    const wrapped = await wrapWithPassphrase(generateDataKey(), phrase, OWNER, argon2id);
    const wrong = { code: "vault_wrong_secret" };

    await expect(unwrapWithPassphrase(wrapped, `${phrase} x`, OWNER, argon2id)).rejects.toMatchObject(wrong);
    await expect(unwrapWithPassphrase(wrapped, phrase, "conta-2", argon2id)).rejects.toMatchObject(wrong);
  });

  it("abre com o código de recuperação", async () => {
    const raw = generateDataKey();
    const wrapped = await wrapWithRecoveryCode(raw, code, OWNER);

    expect(await unwrapWithRecoveryCode(wrapped, code.toLowerCase(), OWNER)).toEqual(raw);
    await expect(unwrapWithRecoveryCode(wrapped, code, "conta-2")).rejects.toMatchObject({
      code: "vault_wrong_secret",
    });
    await expect(unwrapWithRecoveryCode(wrapped, "0000", OWNER)).rejects.toMatchObject({
      code: "vault_wrong_secret",
    });
  });

  it.each([
    { memoryKiB: 1024 },
    { memoryKiB: 4 * 1024 * 1024 },
    { iterations: 1 },
    { iterations: 1000 },
    { memoryKiB: Number.NaN },
    { name: "md5" },
    { salt: "" },
  ])("recusa parâmetros estranhos vindos do banco: %o", async (change) => {
    const wrapped = await wrapWithPassphrase(generateDataKey(), phrase, OWNER, argon2id);
    let derived = false;
    const derive = async () => {
      derived = true;
      return new Uint8Array(32);
    };

    await expect(
      unwrapWithPassphrase(
        { ...wrapped, kdf: { ...wrapped.kdf, ...change } } as PassphraseWrap,
        phrase,
        OWNER,
        derive,
      ),
    ).rejects.toMatchObject({ code: "vault_unreadable" });
    expect(derived).toBe(false);
  });
});

// Gravados uma vez. Se falharem, a mudança impede abrir dados que já existem.
const OLD_DATA = {
  passphrase: {
    v: 1,
    kdf: {
      name: "argon2id",
      salt: "tgDgwZsgyN74X66zAPVZVQ",
      memoryKiB: 65536,
      iterations: 3,
    },
    sealed: "v1.6iFRRPd8pvVbOY_4.Uwj1QQFfGZ1c9ArprzbMx_oM0l_rMZqRgAvwL9vJGMmWQKRI0JkwqntrEmVoMfOm",
  } satisfies PassphraseWrap,
  recovery: {
    v: 1,
    kdf: {
      name: "hkdf-sha256",
      salt: "u1GAD_oJz-0TjDbpD5dTXQ",
    },
    sealed: "v1.M2X_J_APQtEKMDkq.ZoLFqp4pgqxDlZI7_C-o6rtdk3b4pKpKIxRKP2rhojALnLbnIlW-l8cLosQ3ISeD",
  } satisfies RecoveryWrap,
  record: 
    "v1.wQxk8pGKx-hMlAGP.jINe5sFZpkV31BS8vYVOWNseP4T7SpLEWaicLzVTRG_xOGnuoFoXZqh4BuPBpKMMsiP3JiKR9uT1lW0MHPZswrExBkHc-HGxDdltk9nustP3JDgmKzKRdVljoEE3RlyBBxyxi7wftG27OA6R9nUi4uFgTPC7cDFd85mRcBgZ7KlS-5dLXCWgCW1sGsg0oxpybsitCA0IUB_fSVdGXJTEcb-_fXG5BE1ve0bB8tP1PPuAywdimjbaG2GCQpsSw6niXCCl68e_n2nX2OuOIoe8YFpYPjj2jaxIJkOyGq2Xr0a-t3CPdAbkUg2iixuvx0PyUCDlYKSU7BgPzr7SM6JEhNY-j4U2qcg65DQRYzlHDIc",
};

describe("dados já gravados", () => {
  it("continuam abrindo com a frase e com o código", async () => {
    const place = { table: "customers", id: "paciente-1", ownerId: OWNER };
    for (const raw of [
      await unwrapWithPassphrase(OLD_DATA.passphrase, phrase, OWNER, argon2id),
      await unwrapWithRecoveryCode(OLD_DATA.recovery, code, OWNER),
    ]) {
      expect(await openRecord(await importDataKey(raw), place, OLD_DATA.record)).toEqual({
        name: "Marina Lopes",
      });
    }
  });
});
