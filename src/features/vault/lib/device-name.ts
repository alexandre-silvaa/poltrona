// A ordem importa: quase todos também se dizem Chrome e Safari.
const BROWSERS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\/|OPiOS\//, "Opera"],
  [/SamsungBrowser\//, "Samsung Internet"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X/, "Mac"],
  [/Linux/, "Linux"],
];

const match = (list: [RegExp, string][], text: string) => list.find(([pattern]) => pattern.test(text))?.[1];

/** Nome para a pessoa reconhecer o aparelho na lista: "Chrome no Windows". */
export function deviceName({ userAgent, maxTouchPoints }: Pick<Navigator, "userAgent" | "maxTouchPoints">) {
  const browser = match(BROWSERS, userAgent) ?? "Navegador";
  const system = match(SYSTEMS, userAgent);
  if (!system) return browser;
  // O iPad se apresenta como Mac, mas nenhum Mac tem tela de toque.
  return `${browser} no ${system === "Mac" && maxTouchPoints > 1 ? "iPad" : system}`;
}
