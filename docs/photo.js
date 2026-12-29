import { PHOTO_MAX } from './avatar.js';
import { PICTURE_MAX } from './quiz.js';

const SHAPE = 82 / 70; // Height over width of the frame a photo sits in.

/** Shrinks a photo until it fits. Redrawing it also drops hidden details such as location. `crop` picks the part to keep. */
async function shrink(file, widths, max, crop, enlarge = true) {
  const img = new Image();
  const url = URL.createObjectURL(file);
  try {
    img.src = url;
    await img.decode();
    const { x, y, w, h } = crop(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    const pen = canvas.getContext('2d');
    for (const width of widths.map((size) => Math.min(size, enlarge ? size : w))) {
      canvas.width = width;
      canvas.height = Math.round((width * h) / w);
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(img, x, y, w, h, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const data = canvas.toDataURL('image/jpeg', quality);
        if (data.length <= max) return data;
      }
    }
    throw new Error('Too much detail');
  } catch {
    throw new Error('That photo could not be used. Try another one.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A player's photo, cropped to the frame and small enough for one message. */
export const shrinkPhoto = (file) =>
  shrink(file, [240, 180, 120], PHOTO_MAX, (width, height) => {
    const w = Math.min(width, height / SHAPE);
    return { w, h: w * SHAPE, x: (width - w) / 2, y: (height - w * SHAPE) * 0.35 }; // Faces tend to be above the middle.
  });

/** A picture for a question, kept whole. */
export const shrinkPicture = (file) => shrink(file, [640, 480, 320, 200], PICTURE_MAX, (w, h) => ({ x: 0, y: 0, w, h }));

/** A photo behind the whole page, kept whole. The page crops it to fit the screen. */
export const shrinkBackground = (file, max) => shrink(file, [1600, 1280, 960, 640, 400], max, (w, h) => ({ x: 0, y: 0, w, h }), false);
