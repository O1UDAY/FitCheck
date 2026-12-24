import { canvas } from "../client";
import { dominant } from "../style/colour";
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
type Session = import("onnxruntime-web").InferenceSession;
let ready: Promise<{ ort: typeof import("onnxruntime-web"); s: Session }> | null = null;
const load = () => (ready ??= (async () => { const ort = await import("onnxruntime-web/wasm"); ort.env.wasm.wasmPaths = "/ort/"; ort.env.wasm.numThreads = 1; return { ort: ort as unknown as typeof import("onnxruntime-web"), s: await ort.InferenceSession.create("/models/u2netp.onnx", { executionProviders: ["wasm"] }) as unknown as Session }; })().catch(e => { ready = null; throw e; }));
/** Separates the garment from its background on this device (U²-Net small). Returns an opacity value per pixel. */
export async function findSubject(src: HTMLCanvasElement) {
  const { ort, s } = await load(), N = 320, c = canvas(N, N), g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, N, N); g.drawImage(src, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, x = new Float32Array(3 * N * N), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  let top = 1; for (let i = 0; i < d.length; i++) if (i % 4 < 3) top = Math.max(top, d[i]);
  for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) x[k * N * N + i] = (d[i * 4 + k] / top - mean[k]) / std[k];
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, N, N]) }), y = out[s.outputNames[0]].data as Float32Array;
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < N * N; i++) { lo = Math.min(lo, y[i]); hi = Math.max(hi, y[i]); }
  const m = g.createImageData(N, N); for (let i = 0; i < N * N; i++) { m.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, ((y[i] - lo) / (hi - lo || 1) - 0.25) / 0.5)); }
  g.putImageData(m, 0, 0);
  const big = canvas(src.width, src.height), b = big.getContext("2d", { willReadFrequently: true })!; b.imageSmoothingQuality = "high"; b.drawImage(c, 0, 0, src.width, src.height);
  return big;
}
/** A photo that already has transparent areas keeps them. */
export function hasAlpha(c: HTMLCanvasElement) { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] < 20) n++; return n > d.length / 40 * 0.04; }
export function applyMask(src: HTMLCanvasElement, mask: HTMLCanvasElement) { const o = canvas(src.width, src.height), g = o.getContext("2d")!; g.drawImage(src, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(mask, 0, 0); return o; }
export function coverage(c: HTMLCanvasElement) { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 128) n++; return n / (d.length / 16); }
/** Cuts away empty edges so every piece fills its tile. */
export function trim(c: HTMLCanvasElement, pad = 0.02) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0 || y1 <= y0) return c;
  const p = Math.max(x1 - x0, y1 - y0) * pad; x0 = Math.max(0, x0 - p); y0 = Math.max(0, y0 - p); x1 = Math.min(c.width, x1 + p); y1 = Math.min(c.height, y1 + p);
  const o = canvas(x1 - x0, y1 - y0); o.getContext("2d")!.drawImage(c, -Math.round(x0), -Math.round(y0)); return o;
}
export function coloursOf(c: HTMLCanvasElement) { const k = Math.min(1, 200 / Math.max(c.width, c.height)), s = canvas(c.width * k, c.height * k), g = s.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, 0, 0, s.width, s.height); return dominant(g.getImageData(0, 0, s.width, s.height).data).slice(0, 4).map(x => x.hex); }
