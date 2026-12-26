import { canvas } from "../client";
import type { P } from "./points";
/** Tools for cutting a garment out by hand. They look at colours and at lines you draw, and at nothing else. */
export type Mask = HTMLCanvasElement;
export const fullMask = (w: number, h: number): Mask => { const m = canvas(w, h), g = m.getContext("2d", { willReadFrequently: true })!; g.fillStyle = "#000"; g.fillRect(0, 0, m.width, m.height); return m; };
export function path(g: CanvasRenderingContext2D, pts: P[]) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); }
/** Keeps or removes what lies inside a shape. */
export function polygon(m: Mask, pts: P[], how: "keep" | "cut" | "restore") { if (pts.length < 3) return; const g = m.getContext("2d", { willReadFrequently: true })!; g.save(); g.globalCompositeOperation = how === "keep" ? "destination-in" : how === "cut" ? "destination-out" : "source-over"; g.fillStyle = "#000"; path(g, pts); g.fill(); g.restore(); }
export function stroke(m: Mask, a: P, b: P, size: number, how: "cut" | "restore") { const g = m.getContext("2d", { willReadFrequently: true })!; g.save(); g.globalCompositeOperation = how === "cut" ? "destination-out" : "source-over"; g.strokeStyle = "#000"; g.lineCap = "round"; g.lineWidth = size; g.beginPath(); g.moveTo(...a); g.lineTo(b[0] + 0.01, b[1]); g.stroke(); g.restore(); }
/** Which pixels belong to one connected area of nearly the same colour as the starting points. */
export function similar(d: Uint8ClampedArray, w: number, h: number, seeds: P[], tolerance: number): Uint8Array {
  const out = new Uint8Array(w * h), stack: number[] = [];
  for (const [sx, sy] of seeds) {
    const x0 = Math.min(w - 1, Math.max(0, Math.round(sx))), y0 = Math.min(h - 1, Math.max(0, Math.round(sy))), s = y0 * w + x0; if (out[s]) continue; const c = [d[s * 4], d[s * 4 + 1], d[s * 4 + 2]], t = tolerance * tolerance * 3; out[s] = 1; stack.push(s);
    while (stack.length) { const p = stack.pop()!, x = p % w, y = (p / w) | 0; for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) { if (q < 0 || out[q]) continue; const i = q * 4, a = d[i] - c[0], b = d[i + 1] - c[1], e = d[i + 2] - c[2]; if (a * a + b * b + e * e < t) { out[q] = 1; stack.push(q); } } }
  }
  return out;
}
/** Clears the plain area under the given points. Returns how much was cleared, as a share of the picture. */
export function clearColour(src: HTMLCanvasElement, m: Mask, seeds: P[], tolerance: number) {
  const w = src.width, h = src.height, hit = similar(src.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data, w, h, seeds, tolerance), g = m.getContext("2d", { willReadFrequently: true })!, im = g.getImageData(0, 0, w, h); let n = 0;
  // One pixel next to the cleared area is half see-through, so the edge is not a staircase.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (hit[p]) { if (im.data[p * 4 + 3]) n++; im.data[p * 4 + 3] = 0; } else { let near = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h && hit[Y * w + X]) near++; } if (near) im.data[p * 4 + 3] = Math.min(im.data[p * 4 + 3], 255 - near * 26); } }
  g.putImageData(im, 0, 0); return n / (w * h);
}
const K = [1, 4, 6, 4, 1];
/** The picture with the mask applied. Edge pixels take the colour of the cloth beside them, so no rim of the old background is left. */
export function cutOut(src: HTMLCanvasElement, m: Mask): HTMLCanvasElement {
  const w = src.width, h = src.height, o = canvas(w, h), g = o.getContext("2d", { willReadFrequently: true })!; g.drawImage(src, 0, 0); const im = g.getImageData(0, 0, w, h), d = im.data, s = d.slice(), a = m.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, w, h).data, raw = a.slice(), solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 250;
  // Rounds the staircase that hard edges leave, and takes a sliver off so that no background stays.
  const at = (x: number, y: number) => raw[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4 + 3]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let t = 0; for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) t += at(x + i, y + j) * K[j + 2] * K[i + 2]; a[(y * w + x) * 4 + 3] = Math.min(255, Math.max(0, (t / 256 - 105) * 2.1)); }
  const deep = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) deep[y * w + x] = solid(x, y) && solid(x - 2, y) && solid(x + 2, y) && solid(x, y - 2) && solid(x, y + 2) ? 1 : 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x, i = p * 4; d[i + 3] = Math.min(d[i + 3], a[i + 3]); if (!d[i + 3] || deep[p]) continue; let n = 0, r = 0, q = 0, b = 0; for (let k = 1; k < 5 && !n; k++) for (let j = -k; j <= k; j++) for (let e = -k; e <= k; e++) { const X = x + e, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h || !deep[Y * w + X]) continue; const z = (Y * w + X) * 4; n++; r += s[z]; q += s[z + 1]; b += s[z + 2]; } if (n) { d[i] = r / n; d[i + 1] = q / n; d[i + 2] = b / n; } }
  g.putImageData(im, 0, 0); return o;
}
/** The filled part of a picture. */
export function bounds(c: HTMLCanvasElement) { const d = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, x1 = -1, y0 = c.height, y1 = -1; for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, row: (t: number): P | null => { const y = Math.min(y1, Math.max(y0, Math.round(y0 + t * (y1 - y0)))); let a = -1, z = -1; for (let x = x0; x <= x1; x++) if (d[(y * c.width + x) * 4 + 3] > 90) { if (a < 0) a = x; z = x; } return a < 0 ? null : [(a - x0) / (x1 - x0 || 1), (z - x0) / (x1 - x0 || 1)]; } }; }
