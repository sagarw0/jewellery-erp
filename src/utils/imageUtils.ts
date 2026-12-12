/**
 * Shared image compression and resizing utilities for Barcode items and Order reference photos.
 * Uses browser canvas when available to keep localStorage payloads lightweight.
 */

export function compressCanvasSourceToDataUrl(
  source: HTMLImageElement | HTMLVideoElement,
  maxDimension: number = 900,
  quality: number = 0.82
): string {
  const rawW =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth || source.width;
  const rawH =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight || source.height;

  const scale = Math.min(1, maxDimension / Math.max(rawW || 1, rawH || 1));
  const targetW = Math.max(1, Math.round((rawW || maxDimension) * scale));
  const targetH = Math.max(1, Math.round((rawH || maxDimension) * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not obtain 2D canvas context for image compression');
  }
  ctx.drawImage(source, 0, 0, targetW, targetH);
  return canvas.toDataURL('image/jpeg', quality);
}

export function compressImageFileToDataUrl(
  file: File,
  maxDimension: number = 900,
  quality: number = 0.82
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (!dataUrl) {
        reject(new Error('Empty file content'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          resolve(compressCanvasSourceToDataUrl(img, maxDimension, quality));
        } catch (err) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => reject(new Error('Invalid image file'));
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}
