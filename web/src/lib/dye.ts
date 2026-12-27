"use client";
import { canvas } from "./client";
/** Brightness as the eye sees it, 0 to 100, from a linear light value and back. */
const lin = Float32Array.from({ length: 256 }, (_, v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const bright = (y: number) => (y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y), light = (l: number) => (l > 8 ? ((l + 16) / 116) ** 3 : l / 903.3);
const code = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.min(1, c) ** (1 / 2.4) - 0.055);
const Y = (r: number, g: number, b: number) => 0.2126 * lin[r] + 0.7152 * lin[g] + 0.0722 * lin[b];
/** Bends a value so it nears `room` without ever reaching it. Shading stays gradual there and never turns into a flat patch. */
const bend = (v: number, room: number) => room * Math.tanh(v / room);
/** Halves the finest grain. In a photo it is camera noise as much as cloth, and on a new colour it would look like scratches. */
function smooth(L: Float32Array, d: Uint8ClampedArray, w: number, h: number, r: number) {
  const mean = (src: Float32Array, step: number, len: number, start: (n: number) => number, lines: number) => { const out = new Float32Array(src.length); for (let q = 0; q < lines; q++) for (let p = 0, o = start(q); p < len; p++) { let sum = 0, n = 0; for (let k = Math.max(0, p - r); k <= Math.min(len - 1, p + r); k++) if (d[(o + k * step) * 4 + 3]) { sum += src[o + k * step]; n++; } out[o + p * step] = n ? sum / n : 0; } return out; };
  const soft = mean(mean(L, 1, w, n => n * w, h), w, h, n => n, w); for (let i = 0; i < L.length; i++) L[i] = soft[i] + (L[i] - soft[i]) * 0.45;
}
export type Look = { /** Woven or knitted in several tones, which must stay apart in every colour. */ design?: boolean; /** Less than 1 softens the folds of a creased photo. */ folds?: number };
/** Gives a garment another colour and keeps its folds, seams and shadows. */
export function dye(pic: HTMLCanvasElement, hex: string, { design = false, folds = 1 }: Look = {}): HTMLCanvasElement {
  const { width: w, height: h } = pic, o = canvas(w, h), g = o.getContext("2d", { willReadFrequently: true })!; g.drawImage(pic, 0, 0);
  const im = g.getImageData(0, 0, w, h), d = im.data, end = w * h * 4, count = new Array(101).fill(0), L = new Float32Array(end / 4); let n = 0;
  for (let i = 0, k = 0; i < end; i += 4, k++) { if (!d[i + 3]) continue; L[k] = bright(Y(d[i], d[i + 1], d[i + 2])); if (d[i + 3] > 200) { count[Math.round(L[k])]++; n++; } }
  if (!design) smooth(L, d, w, h, Math.max(1, Math.round(w / 260)));
  const at = (part: number) => { let s = 0, l = 0; for (; l < 100 && s < n * part; l++) s += count[l]; return l; }, goal0 = bright(Y(...([1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]))),
    // A design needs room for its other tones: dark cloth takes the colour on its darker threads, light cloth on its lighter ones.
    mid = at(!design ? 0.5 : goal0 < 40 ? 0.3 : goal0 > 72 ? 0.75 : 0.5), spread = Math.max(1.5, (at(0.88) - at(0.12)) / 2);
  const to = [1, 3, 5].map(i => lin[parseInt(hex.slice(i, i + 2), 16)]), goal = goal0;
  // Very light cloth is drawn a little darker, and very dark cloth a little lighter, or there would be no room left for its folds.
  const base = Math.min(91, Math.max(15, goal)), want = (4 + 3.5 * Math.sin((Math.PI * base) / 100)) * folds, gain = design ? 0.9 : Math.min(1.15, want / spread), up = Math.max(4, Math.min(design ? 46 : 16, 98.5 - base)), down = Math.min(38, base * 0.72), y0 = Math.max(1e-4, light(goal));
  for (let i = 0, k = 0; i < end; i += 4, k++) {
    if (!d[i + 3]) continue; const v = (L[k] - mid) * gain, y = light(base + (v > 0 ? bend(v, up) : bend(v, down))), r = y / y0, top = Math.max(to[0], to[1], to[2]) * r, pale = top > 1 ? (top - 1) / Math.max(1e-6, top - y) : 0;
    for (let c = 0; c < 3; c++) { const x = to[c] * r; d[i + c] = code(Math.max(0, x + (y - x) * pale)); }
  }
  g.putImageData(im, 0, 0); return o;
}
