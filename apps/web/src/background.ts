import { BANNER_H, BANNER_W } from '@bannerly/banner';
import { api } from './api';

export function validateBackgroundFile(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) throw new Error('Choose a PNG, JPEG, or WebP image.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose an image smaller than 10 MB.');
}

async function rasterizeAndUpload(image: CanvasImageSource, rect: { x: number; y: number; w: number; h: number }): Promise<string> {
  const canvas = document.createElement('canvas'); canvas.width = BANNER_W; canvas.height = BANNER_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser could not prepare the image.');
  ctx.drawImage(image, rect.x, rect.y, rect.w, rect.h);
  const data = canvas.toDataURL('image/png');
  if (data.length > 2_800_000) throw new Error('This image is too detailed. Choose a simpler background smaller than 2 MB.');
  return (await api<{ id: string }>('/api/assets', { method: 'POST', json: { data } })).id;
}

// Used by the crop UI. `frame` is the on-screen 4:1 editing box in CSS px, and `pos` is the image's
// current left/top/width/height within that box, in the same CSS px. Both scale uniformly to 1584 x 396.
export async function uploadBackgroundCrop(image: CanvasImageSource, frame: { w: number; h: number }, pos: { x: number; y: number; w: number; h: number }): Promise<string> {
  const s = BANNER_W / frame.w;
  return rasterizeAndUpload(image, { x: pos.x * s, y: pos.y * s, w: pos.w * s, h: pos.h * s });
}
