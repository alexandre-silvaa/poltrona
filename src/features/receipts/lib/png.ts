/** Tamanho e conteúdo de um PNG guardado como `data:`. */
export function pngSize(dataUrl: string) {
  const bytes = Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  // A largura e a altura vêm logo depois da assinatura e do nome do primeiro bloco.
  return { bytes, width: view.getUint32(16), height: view.getUint32(20) };
}

/** Medida para caber na caixa sem deformar. */
export function fitInside({ width, height }: { width: number; height: number }, maxWidth: number, maxHeight: number) {
  const scale = Math.min(maxWidth / width, maxHeight / height);
  return { width: width * scale, height: height * scale };
}
