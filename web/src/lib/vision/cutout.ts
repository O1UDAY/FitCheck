import { canvas } from "../client";
import { dominant } from "../style/colour";
import { unpack } from "./unpack";
import { decode, FULL, prepare, trim, type Crop } from "../picture";
export { decode, FULL, prepare, trim, type Crop };
type Ort = typeof import("onnxruntime-web");
type Tool = { ort: Ort; s: import("onnxruntime-web").InferenceSession; size: number; mean: number[]; std: number[]; gpu: boolean };
/** Two tools do the cutting. The careful one (ISNet) needs a graphics card or a computer with enough memory. The small one (U²-Net) runs anywhere. */
let careful: Promise<Tool | null> | null = null, small: Promise<Tool> | null = null;
const listeners = new Set<(part: number) => void>();
async function fetchAll(url: string) {
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error("The cutout tool could not be loaded."); const all = Number(r.headers.get("content-length")) || 44_237_952, out: Uint8Array[] = []; let n = 0; const from = r.body.getReader();
  for (;;) { const { done, value } = await from.read(); if (done) break; out.push(value); n += value.length; listeners.forEach(f => f(Math.min(1, n / all))); }
  const b = new Uint8Array(n); let o = 0; for (const x of out) { b.set(x, o); o += x.length; } return b;
}
type Gpu = { gpu?: { requestAdapter: () => Promise<unknown> }; deviceMemory?: number };
let card: Promise<boolean> | null = null; const hasCard = () => (card ??= (async () => !!(await (navigator as unknown as Gpu).gpu?.requestAdapter().catch(() => null)))());
const loadCareful = () => (careful ??= (async () => {
  const nav = navigator as unknown as Gpu, phone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820, gpu = await hasCard(); if (!gpu && (phone || (nav.deviceMemory ?? 4) < 8)) return null;
  const file = await unpack(await fetchAll("/models/isnet-2.bin")), make = async (ep: "webgpu" | "wasm"): Promise<Tool> => { const ort = (ep === "webgpu" ? await import("onnxruntime-web/webgpu") : await import("onnxruntime-web/wasm")) as unknown as Ort; ort.env.wasm.wasmPaths = "/ort/"; ort.env.wasm.numThreads = 1; return { ort, s: await ort.InferenceSession.create(file, { executionProviders: [ep] }), size: 1024, mean: [0.5, 0.5, 0.5], std: [1, 1, 1], gpu: ep === "webgpu" }; };
  if (gpu) try { return await make("webgpu"); } catch { if (phone) return null; } return make("wasm");
})().catch(() => null));
const loadSmall = () => (small ??= (async (): Promise<Tool> => { const ort = await import("onnxruntime-web/wasm") as unknown as Ort; ort.env.wasm.wasmPaths = "/ort/"; ort.env.wasm.numThreads = 1; return { ort, s: await ort.InferenceSession.create("/models/u2netp.onnx", { executionProviders: ["wasm"] }), size: 320, mean: [0.485, 0.456, 0.406], std: [0.229, 0.224, 0.225], gpu: false }; })().catch(e => { small = null; throw e; }));
async function run({ ort, s, size: N, mean, std }: Tool, src: HTMLCanvasElement) {
  const c = canvas(N, N), g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.fillStyle = "#fff"; g.fillRect(0, 0, N, N); g.drawImage(src, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, x = new Float32Array(3 * N * N); for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) x[k * N * N + i] = (d[i * 4 + k] / 255 - mean[k]) / std[k];
  const t = new ort.Tensor("float32", x, [1, 3, N, N]), out = await s.run({ [s.inputNames[0]]: t }), first = out[s.outputNames[0]], y = (await first.getData()) as Float32Array; let lo = Infinity, hi = -Infinity; for (let i = 0; i < N * N; i++) { lo = Math.min(lo, y[i]); hi = Math.max(hi, y[i]); }
  const a = new Float32Array(N * N); for (let i = 0; i < a.length; i++) a[i] = (y[i] - lo) / (hi - lo || 1); for (const k of s.outputNames) out[k].dispose(); return a;
}
/** Marks everything within R pixels of a marked pixel. */
function grow(on: Uint8Array, W: number, H: number, R: number) {
  const row = new Uint8Array(on.length), out = new Uint8Array(on.length);
  for (let y = 0; y < H; y++) for (let x = 0, last = -1e4; x < W; x++) { const i = y * W + x; if (on[i]) { for (let k = Math.max(0, x - R, last + 1); k <= x; k++) row[y * W + k] = 1; last = x; } else if (x - last <= R) row[i] = 1; }
  for (let x = 0; x < W; x++) for (let y = 0, last = -1e4; y < H; y++) { const i = y * W + x; if (row[i]) { for (let k = Math.max(0, y - R, last + 1); k <= y; k++) out[k * W + x] = 1; last = y; } else if (y - last <= R) out[i] = 1; }
  return out;
}
/** Closes pinholes inside a part. Larger openings, such as the gap between an arm and the body, stay open. */
function fillHoles(keep: Uint8Array, a: Float32Array, W: number, H: number, most: number) {
  const seen = new Uint8Array(keep.length); for (let i = 0; i < keep.length; i++) { if (keep[i] || seen[i]) continue; const q = [i]; seen[i] = 1; let edge = false; for (let h = 0; h < q.length; h++) { const p = q[h], x = p % W; if (!x || x === W - 1 || p < W || p >= W * (H - 1)) edge = true; for (const n of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < keep.length && !keep[n] && !seen[n]) { seen[n] = 1; q.push(n); } } if (!edge && q.length < most) for (const p of q) { keep[p] = 1; a[p] = 1; } }
}
/** Takes out strips thinner than a shoelace, such as lines between floor tiles or the wire of a hanger, and whatever hung on only by them. */
function noThreads(a: Float32Array, W: number, H: number) {
  const off = new Uint8Array(a.length), r = Math.max(1, Math.round(W / 300)); for (let i = 0; i < a.length; i++) off[i] = a[i] < 0.5 ? 1 : 0; const thick = grow(off, W, H, r); for (let i = 0; i < thick.length; i++) thick[i] = thick[i] ? 0 : 1; const back = grow(thick, W, H, r + 2); let cut = 0, all = 0; for (let i = 0; i < a.length; i++) if (!off[i]) { all++; if (!back[i]) cut++; }
  if (cut < all * 0.06) for (let i = 0; i < a.length; i++) if (!back[i]) a[i] = 0;
}
/** Finds floor or wall that shows between a sleeve and the body. It has a colour that is common around the garment and rare on it. */
export function patches(a: Float32Array, d: Uint8ClampedArray, W: number, H: number) {
  const bin = (i: number) => ((d[i * 4] >> 4) << 8) | ((d[i * 4 + 1] >> 4) << 4) | (d[i * 4 + 2] >> 4), on = new Float32Array(4096), off = new Float32Array(4096); let n = 0, m = 0; for (let i = 0; i < a.length; i++) if (a[i] > 0.6) { on[bin(i)]++; n++; } else if (a[i] < 0.05) { off[bin(i)]++; m++; } if (n < 200 || m < n * 0.05) return 0;
  // Neighbouring shades count too, so light and shadow on the same floor belong together.
  const soft = (h: Float32Array) => { const o = new Float32Array(4096); for (let r = 0; r < 16; r++) for (let g = 0; g < 16; g++) for (let b = 0; b < 16; b++) { let s = 0; for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) if (r + x >= 0 && r + x < 16 && g + y >= 0 && g + y < 16 && b + z >= 0 && b + z < 16) s += h[((r + x) << 8) | ((g + y) << 4) | (b + z)]; o[(r << 8) | (g << 4) | b] = s; } return o; }, O = soft(on), F = soft(off), like = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) if (a[i] > 0.3) { const b = bin(i), p = O[b] / n, q = F[b] / m; if (q > 0.02 && q > p * 5 && p < 0.12) like[i] = 1; }
  const not = new Uint8Array(a.length), r = Math.max(1, Math.round(W / 400)); for (let i = 0; i < a.length; i++) not[i] = like[i] ? 0 : 1; const core = grow(not, W, H, r), seen = new Uint8Array(a.length), gone = new Uint8Array(a.length); let cut = 0;
  for (let i = 0; i < a.length; i++) { if (core[i] || seen[i]) continue; const q = [i]; seen[i] = 1; let edge = false; for (let h = 0; h < q.length; h++) { const p = q[h], x = p % W; for (const o of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (o >= 0 && o < a.length) { if (a[o + (o - p) * (r + 1)] < 0.3) edge = true; if (!core[o] && !seen[o]) { seen[o] = 1; q.push(o); } } } if (q.length > n * (edge ? 0.0012 : 0.004) && q.length < n * 0.12) { cut += q.length; for (const p of q) gone[p] = 1; } }
  if (!cut) return 0; const wide = grow(gone, W, H, r + 2); for (let i = 0; i < a.length; i++) if (wide[i] && (gone[i] || like[i])) a[i] = 0; return cut / n;
}
/** Puts back pale checks and stripes that were taken for the pale wall behind them. Works on a plain wall only, and only when several pieces are missing, so a hanger or the gap beside a sleeve stays out. Returns how many pieces came back. */
export function pale(a: Float32Array, d: Uint8ClampedArray, W: number, H: number) {
  const edge: number[] = []; for (let x = 0; x < W; x += 4) edge.push(x, (H - 1) * W + x); for (let y = 0; y < H; y += 4) edge.push(y * W, y * W + W - 1);
  const mid = (k: number) => edge.map(i => d[i * 4 + k]).sort((x, y) => x - y)[edge.length >> 1], wall = [mid(0), mid(1), mid(2)], light = (i: number) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3, wl = (wall[0] + wall[1] + wall[2]) / 3;
  const tint = (i: number) => { const l = light(i); return Math.hypot(d[i * 4] - l - wall[0] + wl, d[i * 4 + 1] - l - wall[1] + wl, d[i * 4 + 2] - l - wall[2] + wl); };
  if (edge.filter(i => a[i] < 0.5 && tint(i) < 7 && Math.abs(light(i) - wl) < 26).length < edge.length * 0.9) return 0;
  // The wall is what can be reached from the border without a sudden change. Soft shadows belong to it.
  const out = new Uint8Array(a.length), q = edge.filter(i => a[i] < 0.5 && tint(i) < 7); for (const i of q) out[i] = 1;
  for (let h = 0; h < q.length; h++) { const p = q[h], x = p % W; for (const i of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (i >= 0 && i < a.length && !out[i] && a[i] < 0.7 && tint(i) < 7 && Math.abs(light(i) - light(p)) < 8) { out[i] = 1; q.push(i); } }
  // A missing piece has garment on at least three sides.
  const sides = new Uint8Array(a.length); for (let y = 0; y < H; y++) { for (let x = 0, on = 0; x < W; x++) { const i = y * W + x; if (a[i] > 0.6) on = 1; sides[i] += on; } for (let x = W - 1, on = 0; x >= 0; x--) { const i = y * W + x; if (a[i] > 0.6) on = 1; sides[i] += on; } } for (let x = 0; x < W; x++) { for (let y = 0, on = 0; y < H; y++) { const i = y * W + x; if (a[i] > 0.6) on = 1; sides[i] += on; } for (let y = H - 1, on = 0; y >= 0; y--) { const i = y * W + x; if (a[i] > 0.6) on = 1; sides[i] += on; } }
  let all = 0; for (const v of a) if (v > 0.6) all++; const seen = new Uint8Array(a.length), found: number[][] = [];
  for (let i = 0; i < a.length; i++) { if (seen[i] || out[i] || a[i] > 0.6 || sides[i] < 3) continue; const u = [i]; seen[i] = 1; for (let h = 0; h < u.length; h++) { const p = u[h], x = p % W; for (const n of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (n >= 0 && n < a.length && !seen[n] && !out[n] && a[n] <= 0.6 && sides[n] >= 3) { seen[n] = 1; u.push(n); } } found.push(u); }
  // A gap that shows the wall has its colour. Pale cloth of the same colour cannot be told apart, except when it repeats.
  const big = found.filter(u => u.length > all * 0.002), cloth = big.filter(u => u.reduce((n, i) => n + (tint(i) > 7 || Math.abs(light(i) - wl) > 12 ? 1 : 0), 0) > u.length * 0.5); if (big.length < 5) return 0;
  const back = big.length >= 8 ? big : cloth; if (back.length < 4) return 0; const leave = new Uint8Array(a.length); for (const u of big) if (!back.includes(u)) for (const i of u) leave[i] = 1; for (let i = 0; i < a.length; i++) if (!out[i] && !leave[i] && sides[i] >= 3) a[i] = 1; return back.length;
}
/** Drops half-seen things and loose scraps. Clear parts at least a fifth of the largest stay, so a pair of shoes stays a pair. */
export function tidy(from: Float32Array, W: number, H: number) {
  const a = from.slice(); noThreads(a, W, H);
  const id = new Int32Array(W * H), sizes = [0], sure = [0], stack: number[] = []; let n = 0;
  for (let i = 0; i < a.length; i++) { if (id[i] || a[i] < 0.5) continue; n++; let s = 0, c = 0; stack.push(i); id[i] = n; while (stack.length) { const p = stack.pop()!, x = p % W; s++; if (a[p] > 0.8) c++; for (const q of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < a.length && !id[q] && a[q] >= 0.5) { id[q] = n; stack.push(q); } } sizes.push(s); sure.push(c / s); }
  const most = Math.max(...sizes), keep = new Uint8Array(a.length), firm = new Uint8Array(a.length), R = Math.max(2, Math.round(W / 256)); for (let i = 0; i < a.length; i++) if (id[i] && sizes[id[i]] >= most * (sure[id[i]] > 0.5 ? 0.2 : 0.3)) { keep[i] = 1; if (a[i] > 0.8) firm[i] = 1; }
  // Where a part is mostly clear, a faint patch hanging off it is background. Soft edges stay only right next to the part.
  const by = grow(firm, W, H, R * 2); for (let i = 0; i < a.length; i++) if (keep[i] && sure[id[i]] > 0.5 && !by[i]) keep[i] = 0; fillHoles(keep, a, W, H, most * 0.004); const near = grow(keep, W, H, R);
  const o = new Float32Array(a.length); if (!n) return o; for (let i = 0; i < a.length; i++) if (near[i]) { const t = Math.min(1, Math.max(0, (a[i] - 0.3) / 0.5)); o[i] = t * t * (3 - 2 * t); } return o;
}
/** Separates the garment or person from the background, on this device. Returns an opacity value per pixel. `quick` uses the careful tool only where it takes about a second. */
export async function findSubject(src: HTMLCanvasElement, { quick = false, gaps = false, onLoad }: { quick?: boolean; /** Also look for background between sleeves and body. For clothes, not for people. */ gaps?: boolean; onLoad?: (part: number) => void } = {}) {
  if (onLoad) listeners.add(onLoad); let a: Float32Array | null = null, N = 320;
  try { const t = quick && !(await hasCard()) ? null : await loadCareful(); if (t && (t.gpu || !quick)) { a = await run(t, src); N = t.size; } } catch { careful = Promise.resolve(null); } finally { if (onLoad) listeners.delete(onLoad); }
  if (!a) { const t = await loadSmall(); a = await run(t, src); N = t.size; }
  const c = canvas(N, N), g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, N, N); if (gaps) { const px = g.getImageData(0, 0, N, N).data; if (!pale(a, px, N, N)) patches(a, px, N, N); } const m = g.createImageData(N, N), o = tidy(a, N, N); for (let i = 0; i < N * N; i++) m.data[i * 4 + 3] = 255 * o[i]; g.putImageData(m, 0, 0);
  const big = canvas(src.width, src.height), b = big.getContext("2d", { willReadFrequently: true })!; b.imageSmoothingQuality = "high"; b.drawImage(c, 0, 0, src.width, src.height); return big;
}
/** Takes out the one thing that was pressed: everything joined to that spot whose colour changes only gradually. Returns false when there was nothing there. */
export function removeArea(src: HTMLCanvasElement, mask: HTMLCanvasElement, X: number, Y: number) {
  const k = Math.min(1, 640 / Math.max(src.width, src.height)), W = Math.round(src.width * k), H = Math.round(src.height * k), read = (c: HTMLCanvasElement) => { const s = canvas(W, H), g = s.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, W, H); return g.getImageData(0, 0, W, H).data; }, d = read(src), m = read(mask), x0 = Math.round(X * k), y0 = Math.round(Y * k), at = y0 * W + x0; if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H || m[at * 4 + 3] < 40) return false;
  const seen = new Uint8Array(W * H), q = [at], mean = [d[at * 4], d[at * 4 + 1], d[at * 4 + 2]]; seen[at] = 1; let n = 1;
  const far = (i: number, r: ArrayLike<number>, o = 0) => { const a = d[i * 4] - r[o], b = d[i * 4 + 1] - r[o + 1], c = d[i * 4 + 2] - r[o + 2], l = (a + b + c) / 3; return Math.hypot(a - l, b - l, c - l) * 1.6 + Math.abs(l) * 0.55; };
  for (let h = 0; h < q.length; h++) { const p = q[h], x = p % W; for (const i of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (i >= 0 && i < W * H && !seen[i] && m[i * 4 + 3] > 20 && far(i, d, p * 4) < 13 && far(i, mean) < 46) { seen[i] = 1; q.push(i); n++; for (let c = 0; c < 3; c++) mean[c] += (d[i * 4 + c] - mean[c]) / Math.min(n, 4000); } }
  // Crumbs that hung on to what was removed go with it.
  const left = new Uint8Array(W * H), parts: number[][] = []; for (let i = 0; i < left.length; i++) { if (left[i] || seen[i] || m[i * 4 + 3] < 40) continue; const u = [i]; left[i] = 1; for (let h = 0; h < u.length; h++) { const p = u[h], x = p % W; for (const o of [x ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (o >= 0 && o < left.length && !left[o] && !seen[o] && m[o * 4 + 3] >= 40) { left[o] = 1; u.push(o); } } parts.push(u); }
  const largest = parts.reduce((v, u) => Math.max(v, u.length), 0); for (const u of parts) if (u.length < largest * 0.03) for (const p of u) q.push(p);
  const s = canvas(W, H), g = s.getContext("2d")!; g.fillStyle = "#000"; for (const p of q) g.fillRect((p % W) - 1.5, Math.floor(p / W) - 1.5, 4, 4);
  const b = mask.getContext("2d")!; b.globalCompositeOperation = "destination-out"; b.imageSmoothingQuality = "high"; b.drawImage(s, 0, 0, mask.width, mask.height); b.globalCompositeOperation = "source-over"; return true;
}
/** A photo that already has transparent areas keeps them. */
export function hasAlpha(c: HTMLCanvasElement) { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] < 20) n++; return n > d.length / 40 * 0.04; }
export function applyMask(src: HTMLCanvasElement, mask: HTMLCanvasElement) { const o = canvas(src.width, src.height), g = o.getContext("2d")!; g.drawImage(src, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(mask, 0, 0); return o; }
export function coverage(c: HTMLCanvasElement) { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 128) n++; return n / (d.length / 16); }
export function coloursOf(c: HTMLCanvasElement) { const k = Math.min(1, 200 / Math.max(c.width, c.height)), s = canvas(c.width * k, c.height * k), g = s.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, 0, 0, s.width, s.height); return dominant(g.getImageData(0, 0, s.width, s.height).data).slice(0, 4).map(x => x.hex); }
