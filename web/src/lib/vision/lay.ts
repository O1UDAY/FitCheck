import { canvas } from "../client";
import type { P, Pose, Skel } from "../fitting/warp";

/** Where the joints of a worn top go when it is laid out like a catalogue picture: shoulders level, body straight, sleeves hanging a little away from it. Every length stays as it was. */
export function flatSkeleton(S: Skel): Skel {
  const m = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]), s = m(S.lShoulder, S.rShoulder), h = m(S.lHip, S.rHip), sw = len(S.lShoulder, S.rShoulder) / 2, hw = len(S.lHip, S.rHip) / 2, L = len(s, h);
  const D: Skel = { lShoulder: [s[0] - sw, s[1]], rShoulder: [s[0] + sw, s[1]], lHip: [s[0] - hw, s[1] + L], rHip: [s[0] + hw, s[1] + L] };
  // Both sleeves get the same length, because an arm that points at the camera looks shorter than it is.
  const up = Math.max(len(S.lShoulder, S.lElbow), len(S.rShoulder, S.rElbow)), lo = Math.max(len(S.lElbow, S.lWrist), len(S.rElbow, S.rWrist));
  for (const [k, o] of [["l", -1], ["r", 1]] as const) { const a = D[k + "Shoulder"], e: P = [a[0] + o * Math.sin(0.4) * up, a[1] + Math.cos(0.4) * up]; D[k + "Elbow"] = e; D[k + "Wrist"] = [e[0] + o * Math.sin(0.14) * lo, e[1] + Math.cos(0.14) * lo]; }
  return D;
}
/** Bends a picture with a grid of triangles. Colours are read from the picture for every new pixel, so no seams show between triangles. */
export function bend(src: ImageData, map: (p: P) => { p: P; arm: number }, box: { x: number; y: number; w: number; h: number }, cell: number): Put | null {
  const nx = Math.max(2, Math.ceil(box.w / cell)), ny = Math.max(2, Math.ceil(box.h / cell)), at: { s: P; p: P; arm: number }[] = []; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const s: P = [box.x + (box.w * i) / nx, box.y + (box.h * j) / ny], r = map(s); at.push({ s, ...r }); }
  const full = (i: number) => { const x = Math.min(src.width - 1, Math.max(0, Math.round(at[i].s[0]))), y = Math.min(src.height - 1, Math.max(0, Math.round(at[i].s[1]))); return src.data[(y * src.width + x) * 4 + 3] > 8; };
  at.forEach((a, i) => { if (full(i)) { x0 = Math.min(x0, a.p[0]); x1 = Math.max(x1, a.p[0]); y0 = Math.min(y0, a.p[1]); y1 = Math.max(y1, a.p[1]); } });
  if (!Number.isFinite(x0)) return null; // Nothing to bend, for example under the arms of a T-shirt.
  const pad = Math.ceil(cell * 1.5), X = Math.floor(x0) - pad, Y = Math.floor(y0) - pad, W = Math.ceil(x1) + pad - X, H = Math.ceil(y1) + pad - Y, out = new ImageData(W, H), tri: [number, number, number, number][] = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, w = at[a].arm + at[a + 1].arm + at[a + nx + 1].arm; tri.push([a, a + 1, a + nx + 1, w], [a + 1, a + nx + 2, a + nx + 1, w]); }
  tri.sort((a, b) => a[3] - b[3]); const sd = src.data, d = out.data, sw = src.width, sh = src.height;
  for (const [i, j, k] of tri) {
    const A = at[i].p, B = at[j].p, C = at[k].p, det = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(det) < 1e-6) continue;
    const a = at[i].s, b = at[j].s, c = at[k].s, tx = Math.min(A[0], B[0], C[0]), bx = Math.max(A[0], B[0], C[0]), ty = Math.min(A[1], B[1], C[1]), by = Math.max(A[1], B[1], C[1]);
    for (let y = Math.max(0, Math.ceil(ty - Y)); y <= Math.min(H - 1, by - Y); y++) for (let x = Math.max(0, Math.ceil(tx - X)); x <= Math.min(W - 1, bx - X); x++) {
      const px = x + X - A[0], py = y + Y - A[1], u = (px * (C[1] - A[1]) - (C[0] - A[0]) * py) / det, v = ((B[0] - A[0]) * py - px * (B[1] - A[1])) / det; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue;
      const fx = a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]), fy = a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]); if (fx < 0 || fy < 0 || fx >= sw - 1 || fy >= sh - 1) continue;
      const ix = Math.floor(fx), iy = Math.floor(fy), gx = fx - ix, gy = fy - iy, o = (iy * sw + ix) * 4, ws = [(1 - gx) * (1 - gy), gx * (1 - gy), (1 - gx) * gy, gx * gy], os = [o, o + 4, o + sw * 4, o + sw * 4 + 4]; let al = 0, r = 0, g = 0, bl = 0; for (let q = 0; q < 4; q++) { const w = ws[q] * sd[os[q] + 3]; al += w; r += w * sd[os[q]]; g += w * sd[os[q] + 1]; bl += w * sd[os[q] + 2]; }
      if (al < 1) continue; const t = (y * W + x) * 4, f = al / 255, was = (d[t + 3] / 255) * (1 - f), all = f + was; d[t] = (r / 255 + d[t] * was) / all; d[t + 1] = (g / 255 + d[t + 1] * was) / all; d[t + 2] = (bl / 255 + d[t + 2] * was) / all; d[t + 3] = all * 255;
    }
  }
  return { data: out, x: X, y: Y };
}
type Put = { data: ImageData; x: number; y: number };
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1))); return t * t * (3 - 2 * t); };
/** How far the body of the garment reaches to one side, per row. Below the cuffs the outline shows it. Higher up, where a sleeve lies beside it, the last clear value is kept. */
export function sideOf(full: (x: number, y: number) => boolean, cx: number, o: -1 | 1, top: number, bottom: number, sw: number): Float32Array {
  const out = new Float32Array(bottom + 1), edge = (y: number) => { let x = Math.round(cx), last = x, gap = 0; while (Math.abs(x - cx) < sw * 1.6 && gap < 3) { if (full(x, y)) { last = x; gap = 0; } else gap++; x += o; } return last; };
  // The widest row near the hem is the corner. From there up the outline is followed. A sudden jump is a sleeve or a hand, and there the last clear value stays.
  let now = 0, at = bottom; for (let y = bottom; y > bottom - (bottom - top) * 0.16; y--) { const e = (edge(y) - cx) * o; if (e > now && e < sw * 1.1) { now = e; at = y; } } const corner = now;
  for (let y = bottom; y >= top; y--) { if (y <= at) { const e = (edge(y) - cx) * o; if (Math.abs(e - now) < sw * 0.022 && e < corner + sw * 0.05) now = e; } out[y] = cx + o * now; } return out;
}
/** Lays a top that was photographed on a person out straight. Body and sleeves are moved apart from each other, so the body keeps its shape. Returns null when the arms were not seen well enough to trust. */
export function layFlat(cut: HTMLCanvasElement, pose: Pose): HTMLCanvasElement | null {
  const need = ["lShoulder", "rShoulder", "lElbow", "rElbow", "lWrist", "rWrist", "lHip", "rHip"]; if (need.some(k => !pose[k]) || ["lShoulder", "rShoulder", "lElbow", "rElbow"].some(k => pose[k][2] < 0.4)) return null;
  const W = cut.width, H = cut.height, src = cut.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H), A = src.data, full = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && A[(y * W + x) * 4 + 3] > 128; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (full(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 <= x0) return null;
  const S: Skel = Object.fromEntries(need.map(k => [k, [pose[k][0], pose[k][1]] as P])), D = flatSkeleton(S), s: P = [(S.lShoulder[0] + S.rShoulder[0]) / 2, (S.lShoulder[1] + S.rShoulder[1]) / 2], h: P = [(S.lHip[0] + S.rHip[0]) / 2, (S.lHip[1] + S.rHip[1]) / 2], sw = Math.hypot(S.rShoulder[0] - S.lShoulder[0], S.rShoulder[1] - S.lShoulder[1]), L = h[1] - s[1]; if (L < sw * 0.5) return null;
  // The body only turns upright. Its shape is not touched.
  const lean = Math.atan2(h[0] - s[0], h[1] - s[1]), co = Math.cos(lean), si = Math.sin(lean), body = (p: P): P => { const x = p[0] - s[0], y = p[1] - s[1]; return [s[0] + x * co - y * si, s[1] + x * si + y * co]; };
  const pit = s[1] + L * 0.36, sides = { l: sideOf(full, h[0], -1, Math.round(pit), y1, sw), r: sideOf(full, h[0], 1, Math.round(pit), y1, sw) };
  const bone = (a: P, b: P, X: P, Y: P) => { const t = Math.atan2(Y[1] - X[1], Y[0] - X[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]), c = Math.cos(t), z = Math.sin(t); return (p: P): P => { const x = p[0] - a[0], y = p[1] - a[1]; return [X[0] + x * c - y * z, X[1] + x * z + y * c]; }; };
  const part = (k: "l" | "r") => {
    const o = k === "l" ? -1 : 1, a = S[k + "Shoulder"], e = S[k + "Elbow"], w = S[k + "Wrist"], X = body(a), turn: P = [X[0] - D[k + "Shoulder"][0], X[1] - D[k + "Shoulder"][1]], E: P = [D[k + "Elbow"][0] + turn[0], D[k + "Elbow"][1] + turn[1]], Z: P = [D[k + "Wrist"][0] + turn[0], D[k + "Wrist"][1] + turn[1]], up = bone(a, e, X, E), lo0 = bone(e, w, E, Z), la = Math.hypot(e[0] - a[0], e[1] - a[1]), ex = up(e), lo = (p: P): P => { const q = lo0(p); return [q[0] + ex[0] - E[0], q[1] + ex[1] - E[1]]; }, u: P = [(e[0] - a[0]) / la, (e[1] - a[1]) / la], v0 = Math.hypot(w[0] - e[0], w[1] - e[1]) || 1, n: P = [u[0] + (w[0] - e[0]) / v0, u[1] + (w[1] - e[1]) / v0], nl = Math.hypot(...n) || 1;
    const arm = (p: P): P => { const t = step(-0.3 * la, 0.3 * la, ((p[0] - e[0]) * n[0] + (p[1] - e[1]) * n[1]) / nl), q = up(p), r = lo(p); return [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]; };
    const line = (y: number) => { const side = sides[k][Math.min(y1, Math.max(Math.round(pit), Math.round(y)))]; if (y >= pit) return side; const t = Math.min(1, (pit - y) / (pit - a[1])); return side + (a[0] - side) * t; }, out = (p: P) => (p[0] - line(p[1])) * o;
    return { out, arm, weight: (p: P, sleeve: boolean) => { const soft = step(-sw * 0.1, sw * 0.24, out(p)), deep = step(pit, pit + L * 0.3, p[1]); return sleeve ? soft + (1 - soft) * deep : soft * (1 - deep); } };
  };
  const l = part("l"), r = part("r"), of = (p: P) => (p[0] < s[0] + ((h[0] - s[0]) * (p[1] - s[1])) / L ? l : r), map = (sleeve: boolean) => (p: P) => { const q = of(p), w = q.weight(p, sleeve), b = body(p), m = w ? q.arm(p) : b; return { p: [b[0] + (m[0] - b[0]) * w, b[1] + (m[1] - b[1]) * w] as P, arm: w }; };
  // Under the arms the picture is split: what lies outside the body's side belongs to the sleeve.
  const torso = new ImageData(new Uint8ClampedArray(A), W, H), arms = new ImageData(new Uint8ClampedArray(A), W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4 + 3; if (!A[i]) continue; const o = of([x, y]).out([x, y]); if (y > pit) { if (o > 0) torso.data[i] *= Math.max(0, 1 - o); else arms.data[i] = 0; } else if (y < pit - 3 || o < 0) arms.data[i] = 0; }
  // Hairlines along the body are not a sleeve.
  for (let y = Math.max(0, Math.round(pit)); y < H; y++) for (let x = 0, from = 0; x <= W; x++) { if (x < W && arms.data[(y * W + x) * 4 + 3]) continue; if (x - from < sw * 0.07) for (let q = from; q < x; q++) arms.data[(y * W + q) * 4 + 3] = 0; from = x + 1; }
  const cell = Math.max(3, (x1 - x0) / 110), box = { x: x0 - 1, y: y0 - 1, w: x1 - x0 + 3, h: y1 - y0 + 3 }, parts = [bend(torso, map(false), box, cell), bend(arms, map(true), box, cell)].filter((q): q is Put => !!q);
  if (!parts.length) return null; const X = Math.min(...parts.map(q => q.x)), Y = Math.min(...parts.map(q => q.y)), c = canvas(Math.max(...parts.map(q => q.x + q.data.width)) - X, Math.max(...parts.map(q => q.y + q.data.height)) - Y), g = c.getContext("2d", { willReadFrequently: true })!;
  for (const q of parts) { const t = canvas(q.data.width, q.data.height); t.getContext("2d")!.putImageData(q.data, 0, 0); g.drawImage(t, q.x - X, q.y - Y); }
  onlyMain(c); backOfNeck(c, s[0] - X, sw); return c;
}
/** Keeps the garment and drops loose crumbs around it. */
function onlyMain(c: HTMLCanvasElement) {
  const g = c.getContext("2d", { willReadFrequently: true })!, W = c.width, H = c.height, im = g.getImageData(0, 0, W, H), d = im.data, id = new Int32Array(W * H), size = [0], todo: number[] = [];
  for (let i = 0; i < id.length; i++) { if (id[i] || d[i * 4 + 3] < 40) continue; const n = size.length; let k = 0; id[i] = n; todo.push(i); while (todo.length) { const p = todo.pop()!, x = p % W; k++; for (const q of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < id.length && !id[q] && d[q * 4 + 3] >= 40) { id[q] = n; todo.push(q); } } size.push(k); }
  const big = Math.max(...size); for (let i = 0; i < id.length; i++) if (size[id[i]] < big * 0.02) d[i * 4 + 3] = 0; g.putImageData(im, 0, 0);
}
/** Fills the open neck with the inside of the back, in a darker shade of the garment, the way an empty garment looks when it lies flat. */
function backOfNeck(c: HTMLCanvasElement, cx: number, sw: number) {
  const g = c.getContext("2d", { willReadFrequently: true })!, W = c.width, H = c.height, d = g.getImageData(0, 0, W, H).data, top = (x: number) => { for (let y = 0; y < H; y++) if (d[(y * W + x) * 4 + 3] > 128) return y; return H; }, peak = (a: number, b: number) => { let best = Math.round(a); for (let x = Math.round(a); x <= b; x++) if (top(x) < top(best)) best = x; return best; };
  const a = peak(Math.max(0, cx - sw * 0.38), cx - sw * 0.05), b = peak(cx + sw * 0.05, Math.min(W - 1, cx + sw * 0.38)), ya = top(a), yb = top(b); if (b - a < sw * 0.12 || ya >= H || yb >= H) return; const sum = [0, 0, 0]; let n = 0; for (let x = a; x <= b; x += 2) { const y = top(x); for (let k = 6; k < 26 && y + k < H; k += 4) { const i = ((y + k) * W + x) * 4; if (d[i + 3] > 200) { for (let q = 0; q < 3; q++) sum[q] += d[i + q]; n++; } } } if (!n) return;
  const f = canvas(W, H), t = f.getContext("2d")!; t.beginPath(); t.moveTo(a, ya + 3); t.quadraticCurveTo((a + b) / 2, Math.max(ya, yb) + (b - a) * 0.13, b, yb + 3); const solid = (x: number) => { for (let y = 0, run = 0; y < H; y++) { run = d[(y * W + x) * 4 + 3] > 200 ? run + 1 : 0; if (run > sw * 0.05) return y; } return 0; }; let low = 0; for (let x = a; x <= b; x++) low = Math.max(low, solid(x)); /* Everything still see-through between the two sides of the collar is the open neck. The garment itself covers the rest. */ const more = Math.round(sw * 0.09); for (let x = b + 1; x <= Math.min(W - 1, b + more); x++) t.lineTo(x, Math.min(low, top(x) + 3)); t.lineTo(Math.min(W - 1, b + more), low); t.lineTo(Math.max(0, a - more), low); for (let x = Math.max(0, a - more); x < a; x++) t.lineTo(x, Math.min(low, top(x) + 3)); t.closePath(); const tone = (k: number) => `rgb(${sum.map(v => Math.round((v / n) * k)).join()})`, q = t.createLinearGradient(0, Math.min(ya, yb), 0, low); q.addColorStop(0, tone(0.72)); q.addColorStop(1, tone(0.45)); t.fillStyle = q; t.fill();
  g.globalCompositeOperation = "destination-over"; g.drawImage(f, 0, 0); g.globalCompositeOperation = "source-over";
}
