// Photo -> smaller WebP (JPEG where the browser cannot write WebP), longest side at most maxSide
export async function shrinkImage(file: File, maxSide: number, quality: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch {
      throw new Error(`Slika „${file.name}“ ne može da se otvori. Koristi JPG, PNG ili WebP.`);
    }
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Slika ne može da se obradi u ovom pregledaču.');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const toBlob = (type: string) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    const webp = await toBlob('image/webp');
    const blob = webp?.type === 'image/webp' ? webp : await toBlob('image/jpeg');
    if (!blob) throw new Error('Slika ne može da se obradi u ovom pregledaču.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
