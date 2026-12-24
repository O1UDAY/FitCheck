import type { Category } from "../items";
// ImageNet names that mean something in a wardrobe. Many clothes have no matching name, so this is only ever a suggestion.
const MAP: [RegExp, Category, string][] = [
  [/jersey|t-shirt/i, "tops", "T-shirt"], [/sweatshirt/i, "tops", "Sweatshirt"], [/cardigan/i, "tops", "Cardigan"], [/trench coat|fur coat|lab coat/i, "tops", "Coat"], [/\bsuit\b/i, "tops", "Blazer"], [/poncho|kimono/i, "tops", "Overshirt"],
  [/\bjean/i, "bottoms", "Jeans"], [/swimming trunks/i, "bottoms", "Shorts"], [/running shoe/i, "footwear", "Sneakers"], [/loafer/i, "footwear", "Loafers"], [/sandal|clog/i, "footwear", "Sandals"], [/cowboy boot/i, "footwear", "Boots"],
  [/sunglass/i, "accessories", "Sunglasses"], [/watch/i, "accessories", "Watch"], [/stole|wool/i, "accessories", "Scarf"], [/purse|backpack|mailbag/i, "accessories", "Bag"], [/necklace|chain/i, "accessories", "Chain"], [/tie\b/i, "accessories", "Tie"], [/umbrella/i, "accessories", "Umbrella"], [/mitten/i, "accessories", "Gloves"], [/bathing cap|baseball/i, "accessories", "Cap"], [/bonnet/i, "accessories", "Beanie"], [/buckle/i, "accessories", "Belt"], [/\bsock/i, "basics", "Socks"], [/pajama/i, "basics", "Sleepwear"], [/brassiere/i, "basics", "Bra"],
];
export type Suggestion = { category: Category; subcategory: string; score: number };
/** A guess from the outline alone: two legs, two sleeves or a matching pair. `on` is a square picture of the cutout, `tall` its real height over its width. */
export function byShape(on: Uint8Array, N: number, tall: number): Suggestion | null {
  let x0 = N, x1 = -1, y0 = N, y1 = -1; for (let i = 0; i < on.length; i++) if (on[i]) { const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const w = x1 - x0 + 1, h = y1 - y0 + 1; if (w < 8 || h < 8) return null; const ratio = (tall * h) / w;
  // How many separate pieces a row at this height has, and how wide the row is from end to end.
  const row = (t: number) => { const y = Math.min(y1, Math.round(y0 + t * (h - 1))), runs: number[] = []; let n = 0, a = -1, b = -1; for (let x = x0; x <= x1 + 1; x++) if (x <= x1 && on[y * N + x]) { n++; if (a < 0) a = x; b = x; } else if (n) { if (n > 1) runs.push(n); n = 0; } return { runs: runs.length, wide: a < 0 ? 0 : (b - a + 1) / w }; }, share = (from: number, to: number, k: number) => { let n = 0; for (let i = 0; i <= 10; i++) if (row(from + ((to - from) * i) / 10).runs === k) n++; return n / 11; }, say = (category: Category, subcategory: string): Suggestion => ({ category, subcategory, score: 0.1 });
  let gap = 0; for (let x = x0; x <= x1; x++) { let any = false; for (let y = y0; y <= y1; y++) if (on[y * N + x]) { any = true; break; } if (!any) gap++; }
  if (gap && ratio < 1.1) return say("footwear", "Sneakers"); if (share(0.6, 0.95, 2) > 0.7 && share(0.02, 0.15, 1) > 0.6) return ratio > 1.35 ? say("bottoms", "Trousers") : say("bottoms", "Shorts");
  if (share(0.35, 0.75, 3) > 0.4) return ratio > 1.5 ? say("tops", "Coat") : say("tops", "Shirt"); if (ratio > 0.7 && ratio < 1.6 && row(0.3).wide > row(0.85).wide * 1.15 && row(0.03).wide < 0.75) return say("tops", "T-shirt"); return null;
}
let model: Promise<import("@mediapipe/tasks-vision").ImageClassifier> | null = null;
const load = () => (model ??= (async () => { const v = await import("@mediapipe/tasks-vision"); return v.ImageClassifier.createFromOptions(await v.FilesetResolver.forVisionTasks("/mediapipe"), { baseOptions: { modelAssetPath: "/models/efficientnet_lite0.tflite" }, maxResults: 12, scoreThreshold: 0.03 }); })().catch(e => { model = null; throw e; }));
export async function suggest(c: HTMLCanvasElement): Promise<Suggestion | null> {
  const flat = document.createElement("canvas"); flat.width = c.width; flat.height = c.height; const g = flat.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0);
  const best = new Map<string, Suggestion>();
  for (const k of (await load()).classify(flat).classifications[0]?.categories ?? []) { const m = MAP.find(([re]) => re.test(k.categoryName)); if (m) { const o = best.get(m[2]) ?? { category: m[1], subcategory: m[2], score: 0 }; o.score += k.score; best.set(m[2], o); } }
  const [top] = [...best.values()].sort((a, b) => b.score - a.score);
  if (top && top.score > 0.12) return top;
  const N = 96, s = document.createElement("canvas"); s.width = s.height = N; const q = s.getContext("2d")!; q.drawImage(c, 0, 0, N, N); const d = q.getImageData(0, 0, N, N).data; return byShape(Uint8Array.from({ length: N * N }, (_, i) => (d[i * 4 + 3] > 127 ? 1 : 0)), N, c.height / c.width);
}
