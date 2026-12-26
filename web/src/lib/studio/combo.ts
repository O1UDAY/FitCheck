"use client";
import { canvas } from "../client";
import { imageOf, slotOf, type Category, type Item } from "../items";
import type { Person } from "./draw";
import type { Points } from "./points";
import { STOCK } from "./stock";
import { draw, guess, inOrder, isReady, nobody, pictureOf, type Piece } from "./wear";
/** Outfits made of your own pieces plus one you do not own. The piece you do not own is a real photo of that kind of garment, dyed to the suggested colour. */
export type Extra = { group: "layer" | "top" | "bottom" | "shoes"; type: string; category: Category; hex: string; own: Item | null };
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/** Gives a garment another colour and keeps its folds, seams and shadows. Below `sole` the photo stays as it is. */
export function dye(pic: HTMLCanvasElement, hex: string, sole = 1): HTMLCanvasElement {
  const { width: w, height: h } = pic, o = canvas(w, h), g = o.getContext("2d", { willReadFrequently: true })!; g.drawImage(pic, 0, 0); const im = g.getImageData(0, 0, w, h), d = im.data, to = rgb(hex), count = new Array(256).fill(0); let n = 0;
  const lum = (i: number) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, end = Math.round(h * sole) * w * 4;
  for (let i = 0; i < end; i += 4) if (d[i + 3] > 200) { count[Math.round(lum(i))]++; n++; } let mid = 0; for (let s = 0; mid < 255 && s < n / 2; mid++) s += count[mid]; let low = 0; for (let s = 0; low < 255 && s < n / 8; low++) s += count[low]; mid = Math.max(24, mid);
  // Folds are faint in one photo and strong in another. All are brought to about the same strength.
  const deep = Math.min(1.8, Math.max(0.35, Math.log(0.82) / Math.log(Math.min(0.98, low / mid)))), least = 0.3;
  for (let i = 0; i < end; i += 4) { if (!d[i + 3]) continue; const r = Math.max(least, (Math.max(1, lum(i)) / mid) ** deep); for (let k = 0; k < 3; k++) d[i + k] = r <= 1 ? to[k] * r : to[k] + (255 - to[k]) * Math.min(0.75, (r - 1) * 0.32); }
  g.putImageData(im, 0, 0); return o;
}
const blank = (type: string, category: Category, hex: string) => ({ id: `shop-${type}-${hex}`, name: type, category, subcategory: type, colour: hex, fit: "regular" }) as Item;
const shop = (item: Item): Piece | null => { const s = STOCK[item.subcategory]; return s ? { item, key: `shop-${s.file}-${item.colour}`, pic: async () => dye(await pictureOf(`/shop/${s.file}.webp`), item.colour, s.sole), from: s.from, single: item.category === "footwear", open: s.open } : null; };
/** One of your pieces. When its points were never set, they are read from the outline of its picture. */
const mine = (item: Item): Piece | null => (!imageOf(item) ? shop(item) : { item, key: imageOf(item), pic: () => pictureOf(imageOf(item)), from: isReady(item) ? item.studio!.from : (pic: HTMLCanvasElement): Points => guess(item, pic), single: isReady(item) && item.studio!.single });
/** What is worn once the extra piece is on. */
export function wornWith(own: Item[], x: Extra | null): Item[] {
  if (!x) return own; const add = x.own ?? blank(x.type, x.category, x.hex), slot = slotOf(add), out = x.group === "top" ? ["base", "shirt", "mid"] : [slot];
  return [...own.filter(i => !out.includes(slotOf(i))), add];
}
export const combo = (person: Person, own: Item[], x: Extra | null) => { const list = inOrder(wornWith(own, x).filter(i => ["tops", "bottoms", "footwear"].includes(i.category))), top = list.filter(i => i.category === "tops"), bare = list.some(i => i.subcategory === "Shorts"); return draw(bare ? "nobody" : "man", bare ? nobody(person) : person, list.flatMap(i => { const p = own.includes(i) || i === x?.own ? mine(i) : shop(i); return p ? [{ ...p, open: p.open && top.length > 1 && i === top.at(-1), under: top.length > 1 && top.includes(i) && i !== top.at(-1) ? (x?.group === "layer" && top.at(-1) !== list.find(j => j.id.startsWith("shop-")) && i !== x.own ? 0.012 : 0.06) : undefined }] : []; }), true); };
