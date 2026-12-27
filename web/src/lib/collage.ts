/** An outfit laid out flat on a canvas: every piece by itself, the way you would put clothes on a table. */
import type { Look } from "./dye";
import { imageOf, slotOf, type Category, type Item, type Slot } from "./items";
/** Left, top, width and height, in percent of a canvas that is four wide and five high. A piece is fitted inside its box. */
export type Box = [left: number, top: number, width: number, height: number];
export const TALL = 1.25;
const UPPER: Slot[] = ["outer", "mid", "shirt", "base"];
const PLANS: { upper: Box[]; low: Box; shoes: Box; small: Box[] }[] = [
  { upper: [[3, 3, 58, 49]], low: [49, 31, 48, 66], shoes: [9, 74, 32, 21], small: [[66, 4, 27, 24], [5, 53, 18, 12], [26, 53, 18, 12], [40, 86, 13, 11]] },
  { upper: [[2, 2, 51, 49], [53, 3, 43, 33]], low: [48, 38, 48, 60], shoes: [9, 75, 31, 20], small: [[5, 53, 18, 13], [26, 53, 18, 13], [40, 86, 13, 11], [44, 72, 10, 11]] },
  { upper: [[2, 2, 48, 45], [51, 2, 34, 27], [4, 49, 32, 25]], low: [47, 31, 50, 67], shoes: [8, 79, 28, 17], small: [[86, 2, 13, 13], [86, 17, 13, 13], [38, 50, 11, 11], [39, 80, 11, 11]] },
];
/** Where each piece goes. Bottoms come first, so where two edges meet the top lies in front. */
export function lay<T extends Pick<Item, "category" | "subcategory">>(items: T[]): [T, Box][] {
  const of = (s: Slot) => items.filter(i => slotOf(i) === s), upper = UPPER.flatMap(of), low = of("bottom"), shoes = of("shoes"), small = items.filter(i => ![...upper, ...low, ...shoes].includes(i)), plan = PLANS[Math.min(2, Math.max(0, upper.length - 1))];
  // More pieces than there are places for: the next one starts over, moved a little.
  const put = (l: T[], boxes: Box[]) => l.map((i, n): [T, Box] => { const [x, y, w, h] = boxes[n % boxes.length], d = Math.floor(n / boxes.length) * 5; return [i, [Math.max(0, x - d), Math.min(100 - h, y + d), w, h]]; });
  return [...put(low, [plan.low]), ...put(shoes, [plan.shoes]), ...put(upper, plan.upper), ...put(small, plan.small)];
}
/** A picture of an ordinary garment for each kind that can be suggested, and one with a design where there is one. Sources and licences: public/shop/CREDITS.md. */
export type Stock = Look & { file: string; /** There is a second picture, `<file>-own`, of the parts that keep their colour, such as the sole. */ own?: boolean };
export const STOCK: Record<string, Stock> = {
  "T-shirt": { file: "tee" }, Shirt: { file: "shirt" }, "Polo shirt": { file: "polo" }, Sweater: { file: "sweater" }, Sweatshirt: { file: "sweatshirt" }, Hoodie: { file: "hoodie" }, Cardigan: { file: "cardigan" }, Overshirt: { file: "overshirt" }, Blazer: { file: "blazer" }, Jacket: { file: "bomber" }, Bomber: { file: "bomber" }, "Leather jacket": { file: "leather", design: true }, "Rain jacket": { file: "bomber" }, Puffer: { file: "puffer" }, Coat: { file: "coat" },
  Jeans: { file: "jeans" }, "Baggy jeans": { file: "baggy" }, Trousers: { file: "trousers" }, "Formal pants": { file: "formal" }, "Cargo pants": { file: "cargo" }, Chinos: { file: "trousers" }, Joggers: { file: "joggers" }, Shorts: { file: "shorts" },
  Sneakers: { file: "sneakers", own: true }, "Running shoes": { file: "running", own: true }, Loafers: { file: "loafers", own: true }, Boots: { file: "boots", own: true }, "Hiking boots": { file: "hiking", own: true }, "Formal shoes": { file: "derby", own: true }, Sandals: { file: "sandals", own: true },
};
/** `loud` designs fight with another pattern in the same outfit. */
export const DESIGNS: Record<string, { file: string; name: string; loud?: boolean }> = {
  "T-shirt": { file: "tee-stripe", name: "striped", loud: true }, Shirt: { file: "shirt-stripe", name: "striped", loud: true }, Sweater: { file: "sweater-cable", name: "cable-knit" }, Overshirt: { file: "overshirt-check", name: "checked", loud: true },
  "Polo shirt": { file: "polo-waffle", name: "waffle-knit" }, Blazer: { file: "blazer-herringbone", name: "herringbone" }, Cardigan: { file: "cardigan-fairisle", name: "patterned", loud: true }, Hoodie: { file: "hoodie-block", name: "colour-block" },
  Sweatshirt: { file: "sweatshirt-raglan", name: "raglan" }, Bomber: { file: "bomber-varsity", name: "varsity" }, Trousers: { file: "trousers-cord", name: "corduroy" }, Coat: { file: "coat-check", name: "checked", loud: true }, "Formal pants": { file: "formal-pinstripe", name: "pinstripe", loud: true },
};
/** Shades that are shown without a design, so there is always something plain to choose: white, beige, charcoal and dark green. */
const PLAIN = new Set(["#f4f3ef", "#c8b08c", "#4a4b4f", "#23483a"]);
/** The design a suggestion gets next to these clothes: most colours get one, a few stay plain, and nothing loud beside a pattern you wear already. */
export function designFor(type: string, hex: string, beside: Pick<Item, "pattern">[] = []) { const d = DESIGNS[type]; if (!d || PLAIN.has(hex) || (d.loud && beside.some(i => i.pattern && i.pattern !== "plain"))) return null; return d; }
export const stockOf = (i: Pick<Item, "subcategory" | "pattern">): Stock => { const d = DESIGNS[i.subcategory]; return d && i.pattern === d.name ? { file: d.file, design: true } : STOCK[i.subcategory]; };
/** A piece you may not own, to be seen with your own clothes. */
export type Extra = { group: "layer" | "top" | "bottom" | "shoes"; type: string; category: Category; hex: string; own: Item | null };
export const blank = (x: Pick<Extra, "type" | "category" | "hex">, beside: Item[] = []) => ({ id: `shop-${x.type}-${x.hex}`, name: x.type, category: x.category, subcategory: x.type, colour: x.hex, pattern: designFor(x.type, x.hex, beside)?.name ?? "plain", cutout_file: null, original_file: null, sample_key: null }) as Item;
export const isShop = (i: Pick<Item, "id">) => i.id.startsWith("shop-");
export const hasPicture = (i: Item) => isShop(i) || !!imageOf(i);
/** The outfit once the extra piece is part of it. It takes the place of what it would replace. */
export function wornWith(own: Item[], x: Extra): Item[] { const out = x.group === "top" ? ["base", "shirt", "mid"] : [slotOf(x.own ?? blank(x))], rest = own.filter(i => !out.includes(slotOf(i))); return [...rest, x.own ?? blank(x, rest)]; }
