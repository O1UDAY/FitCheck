import { canvas } from "./client";
/** Plain picture handling: opening, turning, cropping and trimming. */
export type Crop = { x: number; y: number; w: number; h: number };
export const FULL: Crop = { x: 0, y: 0, w: 1, h: 1 };
const MAX = 1400;
export async function decode(file: Blob) {
  if (file.size > 40 * 1024 * 1024) throw new Error("That picture is over 40 MB. Choose a smaller one.");
  try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error("That file could not be read as a picture. Use JPG, PNG, WebP or AVIF."); }
}
/** Turns by quarter turns and a fine angle, then crops, then limits the size. */
export function prepare(bmp: ImageBitmap | HTMLCanvasElement, turn: number, crop: Crop) {
  const a = (turn * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), W = bmp.width * c + bmp.height * s, H = bmp.width * s + bmp.height * c, k = Math.min(1, MAX / Math.max(W * crop.w, H * crop.h));
  const out = canvas(W * crop.w * k, H * crop.h * k), g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high"; g.scale(k, k); g.translate(W / 2 - crop.x * W, H / 2 - crop.y * H); g.rotate(a); g.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  return out;
}
/** Cuts away empty edges so every piece fills its tile. */
export function trim(c: HTMLCanvasElement, pad = 0.02) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0 || y1 <= y0) return c;
  const p = Math.max(x1 - x0, y1 - y0) * pad; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width, x1 + p); y1 = Math.min(c.height, y1 + p);
  const o = canvas(x1 - x0, y1 - y0); o.getContext("2d")!.drawImage(c, -Math.round(x0), -Math.round(y0)); return o;
}
