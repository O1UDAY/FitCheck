"use client";
import { canvas } from "../client";
import { imageOf, slotOf, type Category, type Item } from "../items";
import type { Person } from "./draw";
import { path } from "./cut";
import type { Points } from "./points";
import { STOCK } from "./stock";
import { draw, guess, inOrder, isReady, nobody, pictureOf, type Piece } from "./wear";
/** Outfits made of your own pieces plus one you do not own. The piece you do not own is a real photo of that kind of garment, dyed to the suggested colour. */
export type Extra = { group: "layer" | "top" | "bottom" | "shoes"; type: string; category: Category; hex: string; own: Item | null };
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Gives a garment another colour and keeps its folds, seams and shadows. Below `sole` the photo stays as it is. */
export function dye(pic: HTMLCanvasElement, hex: string, sole = 1, /** How strong folds may be: nearer to 1 is smoother. */ even = 0.82): HTMLCanvasElement {
  const { width: w, height: h } = pic, o = canvas(w, h), g = o.getContext("2d", { willReadFrequently: true })!; g.drawImage(pic, 0, 0); const im = g.getImageData(0, 0, w, h), d = im.data, to = rgb(hex), count = new Array(256).fill(0); let n = 0;
  const lum = (i: number) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, end = Math.round(h * sole) * w * 4;
  for (let i = 0; i < end; i += 4) if (d[i + 3] > 200) { count[Math.round(lum(i))]++; n++; } let mid = 0; for (let s = 0; mid < 255 && s < n / 2; mid++) s += count[mid]; let low = 0; for (let s = 0; low < 255 && s < n / 8; low++) s += count[low]; mid = Math.max(24, mid);
  // Folds are faint in one photo and strong in another. All are brought to about the same strength.
  const deep = Math.min(1.8, Math.max(even > 0.82 ? 0.15 : 0.35, Math.log(even) / Math.log(Math.min(0.98, low / mid)))), least = 0.3;
  for (let i = 0; i < end; i += 4) { if (!d[i + 3]) continue; const r = Math.max(least, (Math.max(1, lum(i)) / mid) ** deep); for (let k = 0; k < 3; k++) d[i + k] = r <= 1 ? to[k] * r : to[k] + (255 - to[k]) * Math.min(0.75, (r - 1) * 0.32); }
  g.putImageData(im, 0, 0); return o;
}
const blank = (type: string, category: Category, hex: string) => ({ id: `shop-${type}-${hex}`, name: type, category, subcategory: type, colour: hex, fit: "regular" }) as Item;
const shop = (item: Item, even?: number): Piece | null => { const s = STOCK[item.subcategory]; return s ? { item, key: `shop-${s.file}-${item.colour}-${even ?? ""}`, pic: async () => dye(await pictureOf(`/shop/${s.file}.webp`), item.colour, s.sole, even), from: s.from, single: item.category === "footwear", open: s.open } : null; };
/** One of your pieces. When its points were never set, they are read from the outline of its picture. */
const mine = (item: Item): Piece | null => (!imageOf(item) ? shop(item) : { item, key: imageOf(item), pic: () => pictureOf(imageOf(item)), from: isReady(item) ? item.studio!.from : (pic: HTMLCanvasElement): Points => guess(item, pic), single: isReady(item) && item.studio!.single });
/** What is worn once the extra piece is on. */
export function wornWith(own: Item[], x: Extra | null): Item[] {
  if (!x) return own; const add = x.own ?? blank(x.type, x.category, x.hex), slot = slotOf(add), out = x.group === "top" ? ["base", "shirt", "mid"] : [slot];
  return [...own.filter(i => !out.includes(slotOf(i))), add];
}
/** The collar flaps on the photo of the shirt, folded out over a jumper. */
const FLAPS: [number, number][][] = [[[0.375, 0.03], [0.3, 0.165], [0.375, 0.195], [0.475, 0.155], [0.415, 0.085]], [[0.57, 0.03], [0.65, 0.12], [0.575, 0.19], [0.5, 0.165], [0.55, 0.09]]];
function collar(item: Item): Piece { const s = STOCK.Overshirt; return { item, key: `collar-${item.colour}`, from: s.from, single: false, over: true, pic: async () => { const pic = dye(await pictureOf(`/shop/${s.file}.webp`), item.colour, 1, 0.95), o = canvas(pic.width, pic.height), g = o.getContext("2d", { willReadFrequently: true })!; for (const f of FLAPS) { path(g, f.map(([x, y]) => [x * pic.width, y * pic.height])); g.fill(); } g.globalCompositeOperation = "source-in"; g.drawImage(pic, 0, 0); return o; } }; }
/** The picture of a single piece of the outfit, for the list of layers. */
export const pieceOf = (own: Item[], x: Extra | null, i: Item) => (own.includes(i) || i === x?.own ? mine(i) : shop(i));
export function combo(person: Person, own: Item[], x: Extra | null) {
  const list = inOrder(wornWith(own, x).filter(i => ["tops", "bottoms", "footwear"].includes(i.category))), tops = list.filter(i => i.category === "tops"), last = tops.at(-1), bare = list.some(i => i.subcategory === "Shorts"), extra = tops.find(i => !own.includes(i) && i !== x?.own), under = extra && extra !== last && x?.group === "layer" ? extra : null;
  const pieces = list.flatMap(i => {
    const shirt = i === under && i.subcategory === "Shirt", p = shirt ? shop(i, 0.9) : pieceOf(own, x, i); if (!p) return [];
    return [{ ...p, open: !!p.open && tops.length > 1 && i === last, under: tops.length > 1 && tops.includes(i) && i !== last ? (i === under ? (shirt ? 0.034 : 0.022) : 0.06) : undefined, long: i === under }];
  });
  if (under?.subcategory === "Shirt") pieces.push({ ...collar(under), open: false, under: undefined, long: false });
  return draw(bare ? "nobody" : "man", bare ? nobody(person) : person, pieces, true);
}
