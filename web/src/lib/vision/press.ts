/** Takes creases out of a cutout, like an iron. A crease is a soft band of light or shade a few percent of the garment wide. Finer detail (knit, stitching, zips) and strong marks (prints, logos, seams) are kept, and so is the broad light that gives the piece its shape. */
export function press(d: Uint8ClampedArray, w: number, h: number, strength = 0.75) {
  const n = w * h, L = new Float32Array(n), M = new Float32Array(n); let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < n; i++) { const a = d[i * 4 + 3] / 255; if (a > 0.5) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } M[i] = a > 0.9 ? 1 : 0; L[i] = Math.log(8 + 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]); }
  const size = Math.max(x1 - x0, y1 - y0); if (size < 40) return d;
  const fine = blur(L, M, w, h, Math.max(1, Math.round(size * 0.007))), wide = Math.round(size * 0.085), first = blur(L, M, w, h, wide), plain = M.map((m, i) => (m && Math.abs(fine[i] - first[i]) < 0.3 ? 1 : 0)), broad = blur(L, plain, w, h, wide), edge = blur(M, null, w, h, Math.max(2, Math.round(size * 0.012)));
  for (let i = 0; i < n; i++) {
    if (!M[i]) continue; const band = fine[i] - broad[i], t = Math.abs(band);
    // Soft bands go, strong ones stay. The outline keeps its shade, or the piece would look like paper.
    const soft = t < 0.22 ? 1 : t > 0.5 ? 0 : (0.5 - t) / 0.28, inside = Math.min(1, Math.max(0, (edge[i] - 0.62) / 0.36)), k = Math.exp(-band * strength * soft * inside);
    for (let c = 0; c < 3; c++) d[i * 4 + c] = (d[i * 4 + c] + 8) * k - 8;
  }
  return d;
}
/** Makes a ragged outline even: nicks close, and slivers of what was behind the piece go. */
export function trimEdge(d: Uint8ClampedArray, w: number, h: number) {
  const n = w * h, A = new Float32Array(n); let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let i = 0; i < n; i++) { A[i] = d[i * 4 + 3] / 255; if (A[i] > 0.5) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  const size = Math.max(x1 - x0, y1 - y0); if (size < 40) return d; const r = Math.max(1, Math.round(size * 0.0055)), S = blur(A, null, w, h, r), px = [0, 1, 2].map(c => { const v = new Float32Array(n), solid = new Float32Array(n); for (let i = 0; i < n; i++) { v[i] = d[i * 4 + c]; solid[i] = A[i] > 0.96 ? 1 : 0; } return blur(v, solid, w, h, r * 2); });
  // Slightly inside the old outline, because the outermost pixels still hold some of the old background.
  for (let i = 0; i < n; i++) { const t = Math.min(1, Math.max(0, (S[i] - 0.48) / 0.2)), a = t * t * (3 - 2 * t); if (a > 0 && A[i] < 0.96) for (let c = 0; c < 3; c++) d[i * 4 + c] = px[c][i]; d[i * 4 + 3] = a * 255; }
  return d;
}
/** Three box blurs, close to a Gaussian, counting only pixels inside the mask. */
function blur(src: Float32Array, mask: Float32Array | null, w: number, h: number, r: number) {
  let v = new Float32Array(src.length), m = new Float32Array(src.length); for (let i = 0; i < v.length; i++) { m[i] = mask ? mask[i] : 1; v[i] = src[i] * m[i]; }
  for (let k = 0; k < 3; k++) { v = box(box(v, w, h, r, 1, w), h, w, r, w, 1); m = box(box(m, w, h, r, 1, w), h, w, r, w, 1); }
  for (let i = 0; i < v.length; i++) v[i] = m[i] > 1e-4 ? v[i] / m[i] : src[i]; return v;
}
function box(s: Float32Array, len: number, lines: number, r: number, step: number, next: number) {
  const o = new Float32Array(s.length), q = 1 / (2 * r + 1);
  for (let l = 0; l < lines; l++) { const b = l * next; let t = 0; for (let i = 0; i <= r && i < len; i++) t += s[b + i * step]; for (let i = 0; i < len; i++) { o[b + i * step] = t * q; if (i + r + 1 < len) t += s[b + (i + r + 1) * step]; if (i - r >= 0) t -= s[b + (i - r) * step]; } }
  return o;
}
/** Fades on denim, soles and lenses are part of the piece, so only tops and plain trousers are pressed. */
export const canPress = (i: { category: string; subcategory: string }) => i.category === "tops" || (i.category === "bottoms" && !/jean|cargo/i.test(i.subcategory));
/** A smooth copy of a cutout with an even outline. */
export function pressed(c: HTMLCanvasElement) {
  const o = document.createElement("canvas"); o.width = c.width; o.height = c.height; const x = o.getContext("2d", { willReadFrequently: true })!; x.drawImage(c, 0, 0);
  const p = x.getImageData(0, 0, o.width, o.height); trimEdge(press(p.data, o.width, o.height), o.width, o.height); x.putImageData(p, 0, 0); return o;
}
