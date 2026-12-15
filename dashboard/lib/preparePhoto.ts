'use client';

/**
 * Get a photo ready to upload from the dashboard (3.7.4).
 *
 * Vercel turns away any upload over 4.5MB, and the server's image library cannot read iPhone
 * HEIC photos. So before uploading, the browser:
 *   - leaves small JPG, PNG and WebP files as they are (the server still resizes and converts them);
 *   - shrinks anything larger to at most 2400px wide (the size the site uses) and saves it as
 *     WebP or JPG, well under the limit;
 *   - converts HEIC/HEIF photos the same way, where the browser can read them (Safari on iPhone,
 *     iPad and Mac). iPhones also hand over a JPG on their own when a photo is chosen here.
 */

export const UPLOAD_LIMIT_MB = 4.5;
/** Files up to this size go up untouched; the margin leaves room for the form data around it. */
const PASS_THROUGH_BYTES = 4 * 1024 * 1024;
const TARGET_BYTES = 3.5 * 1024 * 1024;
const MAX_WIDTH = 2400;

const HEIC = /\.(heic|heif)$/i;
const SIMPLE = /^image\/(jpeg|png|webp)$/;

/** Accept list for the file inputs: every image, plus HEIC files some computers report without a type. */
export const PHOTO_ACCEPT = 'image/*,.heic,.heif';

export const isPhoto = (f: File) => f.type.startsWith('image/') || HEIC.test(f.name);
export const isHeic = (f: File) => /^image\/hei[cf]/.test(f.type) || HEIC.test(f.name);

export class PhotoError extends Error {}

async function decode(file: File): Promise<{ draw: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
      return { draw: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall back to an <img>, which some browsers decode more formats with */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    return { draw: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new PhotoError(
      isHeic(file)
        ? `"${file.name}" is an iPhone HEIC photo, and this browser cannot open it. Choose the photo on the iPhone itself (it is converted to JPG automatically), or open it on the computer and save or export it as JPG, then upload that.`
        : `"${file.name}" could not be opened as a photo. Please save it as JPG or PNG and try again.`,
    );
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** Returns the file to upload: the original when it is already fine, otherwise a smaller WebP or JPG. */
export async function preparePhoto(file: File): Promise<File> {
  if (!isPhoto(file)) throw new PhotoError(`"${file.name}" is not a photo. Please choose a JPG, PNG, WebP or HEIC image.`);
  if (SIMPLE.test(file.type) && file.size <= PASS_THROUGH_BYTES) return file;
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') {
    if (file.size <= PASS_THROUGH_BYTES) return file;
    throw new PhotoError(`"${file.name}" is ${(file.size / 1048576).toFixed(1)}MB. The upload limit is ${UPLOAD_LIMIT_MB}MB, so please use a smaller file.`);
  }

  const src = await decode(file);
  try {
    let width = Math.min(src.width, MAX_WIDTH);
    let height = Math.round((src.height * width) / src.width);
    const base = file.name.replace(/\.[a-z0-9]+$/i, '') || 'photo';
    for (let attempt = 0; attempt < 5; attempt++) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src.draw, 0, 0, width, height);
      const quality = attempt < 2 ? 0.86 : 0.78;
      // WebP keeps transparency; browsers that cannot write WebP give PNG back, so use JPG there.
      let blob = await toBlob(canvas, 'image/webp', quality);
      let ext = 'webp';
      if (!blob || blob.type !== 'image/webp') {
        blob = await toBlob(canvas, 'image/jpeg', quality);
        ext = 'jpg';
      }
      if (blob && blob.size <= TARGET_BYTES) return new File([blob], `${base}.${ext}`, { type: blob.type, lastModified: Date.now() });
      width = Math.round(width * 0.8);
      height = Math.round(height * 0.8);
    }
  } finally {
    src.close();
  }
  throw new PhotoError(`"${file.name}" could not be made small enough to upload. Please save it as a JPG under ${UPLOAD_LIMIT_MB}MB and try again.`);
}
