/** O perfil inteiro, cifrado, cabe em 100 mil letras. A imagem fica bem abaixo disso. */
const MAX_LENGTH = 48_000;
const SIZES = [320, 240, 180, 120, 80];

/** Reduz a imagem no próprio navegador e devolve um PNG como `data:`. */
export async function readLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => {
      throw new Error("Esta imagem não abre. Use um arquivo PNG ou JPG.");
    });
    for (const size of SIZES) {
      const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
      const logo = canvas.toDataURL("image/png");
      if (logo.length <= MAX_LENGTH) return logo;
    }
    throw new Error("Esta imagem tem detalhes demais. Use uma mais simples.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
