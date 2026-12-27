/** An outfit laid out flat on a canvas: every piece by itself, the way you would put clothes on a table. */
import { imageOf, slotOf, type Category, type Item, type Slot } from "./items";
/** Left, top, width and height, in percent of a canvas that is four wide and five high. A piece is fitted inside its box. */
export type Box = [left: number, top: number, width: number, height: number];
export const TALL = 1.25;
const UPPER: Slot[] = ["outer", "mid", "shirt", "base"];
const PLANS: { upper: Box[]; low: Box; shoes: Box; small: Box[] }[] = [
  { upper: [[3, 3, 58, 49]], low: [49, 31, 48, 66], shoes: [5, 66, 40, 31], small: [[66, 4, 27, 24], [5, 53, 18, 12], [26, 53, 18, 12], [40, 86, 13, 11]] },
  { upper: [[2, 2, 51, 49], [53, 3, 43, 33]], low: [48, 38, 48, 60], shoes: [5, 67, 38, 30], small: [[5, 53, 18, 13], [26, 53, 18, 13], [40, 86, 13, 11], [44, 72, 10, 11]] },
  { upper: [[2, 2, 48, 45], [51, 2, 34, 27], [4, 49, 32, 25]], low: [47, 31, 50, 67], shoes: [5, 76, 33, 22], small: [[86, 2, 13, 13], [86, 17, 13, 13], [38, 50, 11, 11], [39, 80, 11, 11]] },
];
/** Where each piece goes. Bottoms come first, so where two edges meet the top lies in front. */
export function lay<T extends Pick<Item, "category" | "subcategory">>(items: T[]): [T, Box][] {
  const of = (s: Slot) => items.filter(i => slotOf(i) === s), upper = UPPER.flatMap(of), low = of("bottom"), shoes = of("shoes"), small = items.filter(i => ![...upper, ...low, ...shoes].includes(i)), plan = PLANS[Math.min(2, Math.max(0, upper.length - 1))];
  // More pieces than there are places for: the next one starts over, moved a little.
  const put = (l: T[], boxes: Box[]) => l.map((i, n): [T, Box] => { const [x, y, w, h] = boxes[n % boxes.length], d = Math.floor(n / boxes.length) * 5; return [i, [Math.max(0, x - d), Math.min(100 - h, y + d), w, h]]; });
  return [...put(low, [plan.low]), ...put(shoes, [plan.shoes]), ...put(upper, plan.upper), ...put(small, plan.small)];
}
/** A photo of an ordinary garment for each kind that can be suggested. Everything below `sole` keeps its own colour. Sources and licences: public/shop/CREDITS.md. */
export const STOCK: Record<string, { file: string; sole?: number; /** How even the colour is, when the photo has harsh folds. */ even?: number }> = {
  "T-shirt": { file: "tee" }, Shirt: { file: "shirt", even: 0.93 }, "Polo shirt": { file: "polo" }, Sweater: { file: "sweater" }, Sweatshirt: { file: "sweatshirt" }, Hoodie: { file: "hoodie" }, Cardigan: { file: "cardigan" }, Overshirt: { file: "overshirt", even: 0.93 }, Blazer: { file: "blazer" }, Jacket: { file: "jacket" }, Bomber: { file: "bomber" }, "Leather jacket": { file: "leather" }, "Rain jacket": { file: "rain" }, Puffer: { file: "puffer" }, Coat: { file: "coat" },
  Jeans: { file: "jeans" }, "Baggy jeans": { file: "baggy" }, Trousers: { file: "trousers" }, "Formal pants": { file: "formal" }, "Cargo pants": { file: "cargo" }, Chinos: { file: "chinos" }, Joggers: { file: "joggers" }, Shorts: { file: "shorts" },
  Sneakers: { file: "sneakers", sole: 0.72 }, "Running shoes": { file: "running", sole: 0.8 }, Loafers: { file: "loafers" }, Boots: { file: "boots" }, "Hiking boots": { file: "hiking" }, "Formal shoes": { file: "derby" }, Sandals: { file: "sandals" },
};
/** A piece you may not own, to be seen with your own clothes. */
export type Extra = { group: "layer" | "top" | "bottom" | "shoes"; type: string; category: Category; hex: string; own: Item | null };
export const blank = (x: Pick<Extra, "type" | "category" | "hex">) => ({ id: `shop-${x.type}-${x.hex}`, name: x.type, category: x.category, subcategory: x.type, colour: x.hex, cutout_file: null, original_file: null, sample_key: null }) as Item;
export const isShop = (i: Pick<Item, "id">) => i.id.startsWith("shop-");
export const hasPicture = (i: Item) => isShop(i) || !!imageOf(i);
/** The outfit once the extra piece is part of it. It takes the place of what it would replace. */
export function wornWith(own: Item[], x: Extra): Item[] { const add = x.own ?? blank(x), out = x.group === "top" ? ["base", "shirt", "mid"] : [slotOf(add)]; return [...own.filter(i => !out.includes(slotOf(i))), add]; }
