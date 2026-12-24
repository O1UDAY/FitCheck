import type { Category } from "../items";
// ImageNet names that mean something in a wardrobe. Many clothes have no matching name, so this is only ever a suggestion.
const MAP: [RegExp, Category, string][] = [
  [/jersey|t-shirt/i, "tops", "T-shirt"], [/sweatshirt/i, "tops", "Sweatshirt"], [/cardigan/i, "tops", "Cardigan"], [/trench coat|fur coat|lab coat/i, "tops", "Coat"], [/\bsuit\b/i, "tops", "Blazer"], [/poncho|kimono/i, "tops", "Overshirt"],
  [/\bjean/i, "bottoms", "Jeans"], [/swimming trunks/i, "bottoms", "Shorts"], [/running shoe/i, "footwear", "Sneakers"], [/loafer/i, "footwear", "Loafers"], [/sandal|clog/i, "footwear", "Sandals"], [/cowboy boot/i, "footwear", "Boots"],
  [/sunglass/i, "accessories", "Sunglasses"], [/watch/i, "accessories", "Watch"], [/stole|wool/i, "accessories", "Scarf"], [/purse|backpack|mailbag/i, "accessories", "Bag"], [/necklace|chain/i, "accessories", "Chain"], [/tie\b/i, "accessories", "Tie"], [/umbrella/i, "accessories", "Umbrella"], [/mitten/i, "accessories", "Gloves"], [/bathing cap|baseball/i, "accessories", "Cap"], [/bonnet/i, "accessories", "Beanie"], [/buckle/i, "accessories", "Belt"], [/\bsock/i, "basics", "Socks"], [/pajama/i, "basics", "Sleepwear"], [/brassiere/i, "basics", "Bra"],
];
export type Suggestion = { category: Category; subcategory: string; score: number };
let model: Promise<import("@mediapipe/tasks-vision").ImageClassifier> | null = null;
const load = () => (model ??= (async () => { const v = await import("@mediapipe/tasks-vision"); return v.ImageClassifier.createFromOptions(await v.FilesetResolver.forVisionTasks("/mediapipe"), { baseOptions: { modelAssetPath: "/models/efficientnet_lite0.tflite" }, maxResults: 12, scoreThreshold: 0.03 }); })().catch(e => { model = null; throw e; }));
export async function suggest(c: HTMLCanvasElement): Promise<Suggestion | null> {
  const flat = document.createElement("canvas"); flat.width = c.width; flat.height = c.height; const g = flat.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0);
  const best = new Map<string, Suggestion>();
  for (const k of (await load()).classify(flat).classifications[0]?.categories ?? []) { const m = MAP.find(([re]) => re.test(k.categoryName)); if (m) { const o = best.get(m[2]) ?? { category: m[1], subcategory: m[2], score: 0 }; o.score += k.score; best.set(m[2], o); } }
  const [top] = [...best.values()].sort((a, b) => b.score - a.score);
  return top && top.score > 0.12 ? top : null;
}
