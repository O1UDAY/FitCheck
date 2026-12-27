export type Iron = { /** How much of a fold goes, 0 to 1. */ strength: number; /** How much of the wide shadows between folds goes, 0 to 1. */ flat: number; /** A neckline or collar sits at the top in the middle. Its shade shows the opening, so it stays. */ neck?: boolean };
/** Every cutout goes through here, whether it was uploaded, came from a shop link or is a picture for Ideas.
 * Folds and creases are soft bands of light and shade. They go, at two widths: the fold itself, and the wide shadow around it.
 * Thread, knit, stitching and zips are finer than that and stay. Prints, stripes and logos stay because they differ strongly in brightness or in colour. */
export function press(d: Uint8ClampedArray, w: number, h: number, { strength, flat, neck }: Iron = { strength: 0.9, flat: 0.5 }) {
  const n = w * h, L = new Float32Array(n), M = new Float32Array(n); let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < n; i++) { const a = d[i * 4 + 3] / 255; if (a > 0.5) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } M[i] = a > 0.9 ? 1 : 0; L[i] = Math.log(6 + 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]); }
  const size = Math.max(x1 - x0, y1 - y0); if (size < 40) return d;
  const fine = blur(L, M, w, h, Math.max(1, Math.round(size * 0.0045)));
  // The wide part is worked out on a small copy. It looks the same and keeps phones quick.
  const q = Math.max(1, Math.round(size / 320)), sw = Math.ceil(w / q), sh = Math.ceil(h / q), sn = sw * sh, m = new Float32Array(sn), l = new Float32Array(sn), u = new Float32Array(sn), v = new Float32Array(sn), s = size / q;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!M[i]) continue; const k = ((y / q) | 0) * sw + ((x / q) | 0), r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], t = r + g + b + 40; m[k]++; l[k] += fine[i]; u[k] += (r - g) / t; v[k] += (b - g) / t; }
  for (let k = 0; k < sn; k++) if (m[k]) { l[k] /= m[k]; u[k] /= m[k]; v[k] /= m[k]; m[k] = 1; }
  const fold = Math.max(2, Math.round(s * 0.07)), near = (x: Float32Array) => blur(x, m, sw, sh, Math.max(1, Math.round(s * 0.006))), first = blur(l, m, sw, sh, fold), un = near(u), vn = near(v), uw = blur(u, m, sw, sh, fold), vw = blur(v, m, sw, sh, fold), hue = new Float32Array(sn), plain = new Float32Array(sn);
  for (let k = 0; k < sn; k++) { hue[k] = Math.min(1, Math.max(0, (Math.hypot(un[k] - uw[k], vn[k] - vw[k]) - 0.02) / 0.03)); plain[k] = m[k] && Math.abs(l[k] - first[k]) < 0.35 ? 1 - hue[k] * 0.9 : 0; }
  // Looked at again without the marks found so far. A print is hard to see at first because it colours its own surroundings.
  const clear = blur(l, plain, sw, sh, fold); for (let k = 0; k < sn; k++) if (Math.abs(l[k] - clear[k]) >= 0.35) plain[k] = 0;
  const mid = (x0 + x1) / 2, wide = Math.max(1, (x1 - x0) * 0.2), deep = Math.max(1, (y1 - y0) * 0.24);
  const around = blur(l, plain, sw, sh, fold), whole = blur(l, plain, sw, sh, Math.max(3, Math.round(s * 0.24))), rim = blur(m, null, sw, sh, Math.max(1, Math.round(s * 0.008)), true);
  // How creased is it? A smooth piece keeps its natural folds, because without any it looks like paper. A creased one is ironed down to about that level.
  let n1 = 0, folds = 0, shade = 0; for (let k = 0; k < sn; k++) if (plain[k] > 0.5 && rim[k] > 0.95) { n1++; folds += (l[k] - around[k]) ** 2; shade += (around[k] - whole[k]) ** 2; }
  const need = (sum: number, fine: number) => Math.max(0, 1 - fine / Math.max(1e-6, Math.sqrt(sum / Math.max(1, n1)))), one = strength * need(folds, 0.022), two = flat * need(shade, 0.03);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) / q - 0.5)), a = fy | 0, a2 = Math.min(sh - 1, a + 1), ty = fy - a;
    for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!M[i]) continue; const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) / q - 0.5)), b = fx | 0, b2 = Math.min(sw - 1, b + 1), tx = fx - b, at = (z: Float32Array) => (z[a * sw + b] * (1 - tx) + z[a * sw + b2] * tx) * (1 - ty) + (z[a2 * sw + b] * (1 - tx) + z[a2 * sw + b2] * tx) * ty;
      const ar = at(around), band = fine[i] - ar, t = Math.abs(band);
      // Soft bands go, strong ones stay. The outline keeps its shade, or the piece would look like paper.
      const soft = t < 0.25 ? 1 : t > 0.6 ? 0 : (0.6 - t) / 0.35, keep = neck ? 1 - 0.8 * Math.min(1, Math.max(0, (1 - Math.hypot((x - mid) / wide, (y - y0) / deep)) / 0.4)) : 1, inside = Math.min(1, Math.max(0, (at(rim) - 0.6) / 0.35)), k = Math.exp(-(band * one + (ar - at(whole)) * two) * soft * inside * (1 - at(hue)) * keep);
      for (let c = 0; c < 3; c++) d[i * 4 + c] = (d[i * 4 + c] + 6) * k - 6;
    }
  }
  return d;
}
/** Makes a ragged outline even: nicks close, and slivers of what was behind the piece go. */
export function trimEdge(d: Uint8ClampedArray, w: number, h: number) {
  const n = w * h, A = new Float32Array(n); let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let i = 0; i < n; i++) { A[i] = d[i * 4 + 3] / 255; if (A[i] > 0.5) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const size = Math.max(x1 - x0, y1 - y0); if (size < 40) return d; const r = Math.max(1, Math.round(size * 0.0055)), S = blur(A, null, w, h, r, true), px = [0, 1, 2].map(c => { const v = new Float32Array(n), solid = new Float32Array(n); for (let i = 0; i < n; i++) { v[i] = d[i * 4 + c]; solid[i] = A[i] > 0.96 ? 1 : 0; } return blur(v, solid, w, h, r * 2); });
  // Slightly inside the old outline, because the outermost pixels still hold some of the old background.
  for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, (S[i] - 0.48) / 0.2)), a = t * t * (3 - 2 * t); if (a > 0 && A[i] < 0.96) for (let c = 0; c < 3; c++) d[i * 4 + c] = px[c][i]; d[i * 4 + 3] = a * 255; }
  return d;
}
/** Three box blurs, close to a Gaussian, counting only pixels inside the mask. With `open`, everything beyond the picture counts as empty, so an outline that touches the border is treated like any other. */
function blur(src: Float32Array, mask: Float32Array | null, w: number, h: number, r: number, open = false) {
  let v = new Float32Array(src.length), m = new Float32Array(src.length); for (let i = 0; i < v.length; i++) { m[i] = mask ? mask[i] : 1; v[i] = src[i] * m[i]; }
  for (let k = 0; k < 3; k++) { v = box(box(v, w, h, r, 1, w), h, w, r, w, 1); m = box(box(m, w, h, r, 1, w), h, w, r, w, 1); }
  if (open) return v;
  for (let i = 0; i < v.length; i++) v[i] = m[i] > 1e-4 ? v[i] / m[i] : src[i]; return v;
}
function box(s: Float32Array, len: number, lines: number, r: number, step: number, next: number) {
  const o = new Float32Array(s.length), q = 1 / (2 * r + 1);
  for (let l = 0; l < lines; l++) { const b = l * next; let t = 0; for (let i = 0; i <= r && i < len; i++) t += s[b + i * step]; for (let i = 0; i < len; i++) { o[b + i * step] = t * q; if (i + r + 1 < len) t += s[b + (i + r + 1) * step]; if (i - r >= 0) t -= s[b + (i - r) * step]; } }
  return o;
}
/** How hard to iron each kind. Fades in denim, the shine of leather and the quilting of a puffer belong to the piece, so those get a lighter hand. Shoes and accessories are not ironed. */
export function ironFor(i: { category: string; subcategory: string }): Iron | null {
  if (i.category !== "tops" && i.category !== "bottoms") return null;
  return /puffer|leather/i.test(i.subcategory) ? { strength: 0.3, flat: 0.2, neck: true } : /jean/i.test(i.subcategory) ? { strength: 0.7, flat: 0.3 } : { strength: 0.9, flat: 0.5, neck: i.category === "tops" };
}
/** An ironed copy of a cutout with an even outline. */
export function pressed(c: HTMLCanvasElement, how: Iron) {
  const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; const x = o.getContext("2d", { willReadFrequently: true })!; x.drawImage(c, 0, 0);
  const p = x.getImageData(0, 0, o.width, o.height); trimEdge(press(p.data, o.width, o.height, how), o.width, o.height); x.putImageData(p, 0, 0); return o;
}
