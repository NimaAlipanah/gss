/** آپلود از طریق JSON+Base64 تا Gateway multipart را خراب نکند. */

export type JsonBase64File = {
  fileName: string;
  mimeType: string;
  dataBase64: string;
};

export async function fileToJsonBase64(file: File): Promise<JsonBase64File> {
  const buffer = await file.arrayBuffer();
  return {
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
    dataBase64: arrayBufferToBase64(buffer),
  };
}

export async function filesToJsonBase64(files: File[]): Promise<JsonBase64File[]> {
  return Promise.all(files.map(fileToJsonBase64));
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunk = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
