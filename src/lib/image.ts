/** Achica una foto a un máximo de `max` px y la convierte a JPEG (bytes). Respeta la orientación EXIF. */
export async function compressImage(file: Blob, max = 1600, quality = 0.82): Promise<Uint8Array<ArrayBuffer>> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => {
    throw new Error('No se pudo leer la imagen (prueba con una foto JPG o PNG)');
  });
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo comprimir la foto'))), 'image/jpeg', quality));
  return new Uint8Array(await blob.arrayBuffer());
}
