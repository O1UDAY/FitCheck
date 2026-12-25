import { TYPES, type Category } from "../items";
export type Suggestion = { category: Category; subcategory: string; score: number; /** The next best type, offered as a second choice. */ or?: { category: Category; subcategory: string } };
/** A guess from the outline alone: two legs, two sleeves or a matching pair. `on` is a square picture of the cutout, `tall` its real height over its width. */
export function byShape(on: Uint8Array, N: number, tall: number): Suggestion | null {
  let x0 = N, x1 = -1, y0 = N, y1 = -1; for (let i = 0; i < on.length; i++) if (on[i]) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 8 || h < 8) return null; const ratio = (tall * h) / w;
  // How many separate pieces a row at this height has, and how wide the row is from end to end.
  const row = (t: number) => { const y = Math.min(y1, Math.round(y0 + t * (h - 1))), runs: number[] = []; let n = 0, a = -1, b = -1; for (let x = x0; x <= x1 + 1; x++) if (x <= x1 && on[y * N + x]) { n++; if (a < 0) a = x; b = x; } else if (n) { if (n > 1) runs.push(n); n = 0; } return { runs: runs.length, wide: a < 0 ? 0 : (b - a + 1) / w }; }, share = (from: number, to: number, k: number) => { let n = 0; for (let i = 0; i <= 10; i++) if (row(from + ((to - from) * i) / 10).runs === k) n++; return n / 11; }, say = (category: Category, subcategory: string): Suggestion => ({ category, subcategory, score: 0.1 });
  let gap = 0; for (let x = x0; x <= x1; x++) { let any = false; for (let y = y0; y <= y1; y++) if (on[y * N + x]) { any = true; break; } if (!any) gap++; }
  if (gap && ratio < 1.1) return say("footwear", "Sneakers"); if (share(0.6, 0.95, 2) > 0.7 && share(0.02, 0.15, 1) > 0.6) return ratio > 1.35 ? say("bottoms", "Trousers") : say("bottoms", "Shorts");
  if (share(0.35, 0.75, 3) > 0.4) return ratio > 1.5 ? say("tops", "Coat") : say("tops", "Shirt"); if (ratio > 0.7 && ratio < 1.6 && row(0.3).wide > row(0.85).wide * 1.15 && row(0.03).wide < 0.75) return say("tops", "T-shirt"); return null;
}
type Net = { classes: string[]; scale: number; bias: number[]; weights: string };
/** A general picture recogniser gives 1,000 numbers. A small table trained for this app on about 4,500 labelled clothing photos (tools/types) turns them into clothing types. */
let model: Promise<{ see: import("@mediapipe/tasks-vision").ImageClassifier; net: Net; w: Int8Array }> | null = null;
const load = () => (model ??= (async () => { const [v, net] = await Promise.all([import("@mediapipe/tasks-vision"), import("./types.json").then(m => m.default as Net)]), b = atob(net.weights), w = new Int8Array(b.length); for (let i = 0; i < w.length; i++) w[i] = b.charCodeAt(i); return { see: await v.ImageClassifier.createFromOptions(await v.FilesetResolver.forVisionTasks("/mediapipe"), { baseOptions: { modelAssetPath: "/models/efficientnet_lite0.tflite" }, maxResults: -1 }), net, w }; })().catch(e => { model = null; throw e; }));
const typed = (subcategory: string) => ({ category: (Object.keys(TYPES) as Category[]).find(c => TYPES[c][subcategory])!, subcategory });
/** Chances for every type, from the 1,000 numbers. */
export function chances(seen: Float32Array, net: Net, w: Int8Array) { const K = net.classes.length, z = net.bias.slice(); for (let i = 0; i < 1000; i++) { const x = Math.log(seen[i] + 1e-5) * net.scale; for (let k = 0; k < K; k++) z[k] += x * w[i * K + k]; } const top = Math.max(...z), e = z.map(v => Math.exp(v - top)), s = e.reduce((a, b) => a + b, 0); return net.classes.map((name, k) => ({ name, p: e[k] / s })).sort((a, b) => b.p - a.p); }
/** `cut` is the finished cutout. `photo` is the picture it came from, which the recogniser knows better. */
export async function suggest(cut: HTMLCanvasElement, photo?: HTMLCanvasElement): Promise<Suggestion | null> {
  const { see, net, w } = await load(), s = document.createElement("canvas"); s.width = s.height = 260; const g = s.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high";
  if (photo) g.drawImage(photo, 0, 0, 260, 260); else { g.fillStyle = "#c9b79c"; g.fillRect(0, 0, 260, 260); const k = Math.min(230 / cut.width, 230 / cut.height); g.drawImage(cut, (260 - cut.width * k) / 2, (260 - cut.height * k) / 2, cut.width * k, cut.height * k); }
  const seen = new Float32Array(1000); let denim = 0; for (const c of see.classify(s).classifications[0]?.categories ?? []) { seen[c.index] = c.score; if (/\bjean/i.test(c.categoryName)) denim = c.score; }
  const [a, b] = chances(seen, net, w), tall = cut.height / cut.width, name = (n: string) => (((n === "Trousers" || (n === "Shorts" && tall > 1.45)) && denim > 0.2) ? "Jeans" : n === "Shorts" && tall > 1.45 ? "Trousers" : n === "Jacket" && tall > 1.3 ? "Coat" : n);
  if (a.p > 0.3) return { ...typed(name(a.name)), score: a.p, or: b.p > 0.06 ? typed(name(b.name)) : undefined };
  const N = 96, o = document.createElement("canvas"); o.width = o.height = N; const q = o.getContext("2d")!; q.drawImage(cut, 0, 0, N, N); const d = q.getImageData(0, 0, N, N).data; return byShape(Uint8Array.from({ length: N * N }, (_, i) => (d[i * 4 + 3] > 127 ? 1 : 0)), N, tall) ?? { ...typed(name(a.name)), score: a.p, or: typed(name(b.name)) };
}
/** The part of a photo that holds the garment, with a little room around it. */
export function around(photo: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const N = 120, s = document.createElement("canvas"); s.width = s.height = N; const g = s.getContext("2d", { willReadFrequently: true })!; g.drawImage(mask, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data; let x0 = N, x1 = 0, y0 = N, y1 = 0; for (let i = 0; i < N * N; i++) if (d[i * 4 + 3] > 127) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (x1 <= x0) return photo;
  const p = 6, X = Math.max(0, x0 - p) / N, Y = Math.max(0, y0 - p) / N, w = Math.min(N, x1 + p) / N - X, h = Math.min(N, y1 + p) / N - Y, o = document.createElement("canvas"); o.width = Math.max(1, w * photo.width); o.height = Math.max(1, h * photo.height); o.getContext("2d")!.drawImage(photo, -X * photo.width, -Y * photo.height); return o;
}
