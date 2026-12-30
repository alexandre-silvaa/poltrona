export const downloadFile = (text: string, name: string) =>
  downloadBlob(new Blob([text], { type: "application/json" }), name);

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Alguns navegadores ainda estão lendo o endereço logo depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
