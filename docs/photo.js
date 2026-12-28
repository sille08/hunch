import { PHOTO_MAX } from './avatar.js';

const SHAPE = 82 / 70; // Height over width of the frame a photo sits in.

/** Crops a photo to the frame and shrinks it until it fits in one message. Redrawing it also drops hidden details such as location. */
export async function shrinkPhoto(file) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const w = Math.min(img.naturalWidth, img.naturalHeight / SHAPE);
    const x = (img.naturalWidth - w) / 2;
    const y = (img.naturalHeight - w * SHAPE) * 0.35; // Faces tend to be above the middle.
    const canvas = document.createElement('canvas');
    const pen = canvas.getContext('2d');
    for (const width of [240, 180, 120]) {
      canvas.width = width;
      canvas.height = Math.round(width * SHAPE);
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(img, x, y, w, w * SHAPE, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const data = canvas.toDataURL('image/jpeg', quality);
        if (data.length <= PHOTO_MAX) return data;
      }
    }
    throw new Error('Too much detail');
  } catch {
    throw new Error('That photo could not be used. Try another one.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
