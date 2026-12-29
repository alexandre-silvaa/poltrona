export function downloadFile(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Alguns navegadores ainda estão lendo o endereço logo depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
