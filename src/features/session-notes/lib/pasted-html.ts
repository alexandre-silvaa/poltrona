/** Só há um nível de título e não há tabela: sem isto, o título colado vira texto comum e as células grudam. */
export function adaptPastedHtml(html: string): string {
  return html.replace(/(<\/?)h[1-6]\b/gi, "$1h2").replace(/<\/t[dh]>/gi, " $&");
}
