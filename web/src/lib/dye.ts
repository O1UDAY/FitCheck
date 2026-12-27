"use client";
import { canvas } from "./client";
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Gives a garment another colour and keeps its folds, seams and shadows. Below `sole` the photo stays as it is. */
export function dye(pic: HTMLCanvasElement, hex: string, sole = 1, /** How strong folds may be: nearer to 1 is smoother. */ even = 0.82): HTMLCanvasElement {
  const { width: w, height: h } = pic, o = canvas(w, h), g = o.getContext("2d", { willReadFrequently: true })!; g.drawImage(pic, 0, 0); const im = g.getImageData(0, 0, w, h), d = im.data, to = rgb(hex), count = new Array(256).fill(0); let n = 0;
  const lum = (i: number) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, end = Math.round(h * sole) * w * 4;
  for (let i = 0; i < end; i += 4) if (d[i + 3] > 200) { count[Math.round(lum(i))]++; n++; } let mid = 0; for (let s = 0; mid < 255 && s < n / 2; mid++) s += count[mid]; let low = 0; for (let s = 0; low < 255 && s < n / 8; low++) s += count[low]; mid = Math.max(24, mid);
  // Folds are faint in one photo and strong in another. All are brought to about the same strength.
  const deep = Math.min(1.8, Math.max(even > 0.82 ? 0.15 : 0.35, Math.log(even) / Math.log(Math.min(0.98, low / mid)))), least = 0.3;
  for (let i = 0; i < end; i += 4) { if (!d[i + 3]) continue; const r = Math.max(least, (Math.max(1, lum(i)) / mid) ** deep); for (let k = 0; k < 3; k++) d[i + k] = r <= 1 ? to[k] * r : to[k] + (255 - to[k]) * Math.min(0.75, (r - 1) * 0.32); }
  g.putImageData(im, 0, 0); return o;
}
