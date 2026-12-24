import { imageOf, slotOf, type Item, type Slot } from "../items";
import type { Cloth, Who } from "./load";
/** Which 3D garment stands for a piece. The cut comes from its type, the colour from the piece itself. */
type Cut = { model: string; keep?: number; rough?: number; flat?: boolean; shine?: number };
export type Extra = "beanie" | "cap" | "sunglasses" | "scarf" | "watch" | "bag" | "gloves" | "belt" | "tie";
const CUT: Record<string, Cut> = {
  "T-shirt": { model: "tee", flat: true }, "Inner layer": { model: "tee_long", flat: true }, "Polo shirt": { model: "polo" }, "Shirt": { model: "shirt_plain" }, "Sweater": { model: "knit", rough: 0.95 }, "Sweatshirt": { model: "tee_long", flat: true, rough: 0.95 }, "Hoodie": { model: "hoodie", rough: 0.95, flat: true }, "Cardigan": { model: "cardigan", rough: 0.95 }, "Overshirt": { model: "puffer" },
  "Blazer": { model: "blazer" }, "Jacket": { model: "puffer" }, "Bomber": { model: "puffer", rough: 0.6 }, "Leather jacket": { model: "puffer", rough: 0.34, shine: 0.35 }, "Rain jacket": { model: "puffer", rough: 0.45 }, "Puffer": { model: "puffer", rough: 0.5 }, "Coat": { model: "coat", rough: 0.95, flat: true },
  "Jeans": { model: "jeans" }, "Baggy jeans": { model: "jeans" }, "Trousers": { model: "trousers" }, "Cargo pants": { model: "jeans_loose" }, "Chinos": { model: "trousers" }, "Joggers": { model: "trousers_wide", rough: 0.95 }, "Shorts": { model: "trousers" }, "Formal pants": { model: "trousers" },
  "Sneakers": { model: "sneakers", rough: 0.6 }, "Running shoes": { model: "runners", rough: 0.6 }, "Loafers": { model: "monk", rough: 0.35 }, "Boots": { model: "biker", rough: 0.45 }, "Hiking boots": { model: "boots", rough: 0.6 }, "Formal shoes": { model: "oxford", rough: 0.28 }, "Sandals": { model: "sandals" },
};
const EXTRA: Record<string, Extra> = { Beanie: "beanie", Cap: "cap", Sunglasses: "sunglasses", Scarf: "scarf", Watch: "watch", Bag: "bag", Gloves: "gloves", Belt: "belt", Tie: "tie" };
/** Order from the skin outwards. Shoes sit under the hem of the trousers. */
const LAYER: Partial<Record<Slot, number>> = { shoes: 0, bottom: 1, base: 2, shirt: 3, mid: 4, outer: 5 };
export type Worn = { clothes: (Cloth & { id: string; print?: string })[]; extras: { id: string; kind: Extra; colour: string }[]; unseen: Item[] };
const ROOM: Record<string, number> = { relaxed: 0.006, oversized: 0.014, baggy: 0.021 };
export const canShow = (i: Item) => !!CUT[i.subcategory] || !!EXTRA[i.subcategory];
export function cutOf(i: Item): Cut | null { const c = CUT[i.subcategory]; if (!c) return null; if (i.subcategory === "Shirt" && i.pattern === "stripe") return { model: "shirt", keep: 0.35 }; if (i.subcategory === "Sweater" && i.fabric === "wool" && i.pattern === "textured") return { model: "rib", rough: 0.95 }; return c; }
/** Turns a list of pieces into layers. Whatever is covered is pressed closer to the skin, so nothing shows through or sticks out. */
export function wear(items: Item[], who: Who, photo = false): Worn {
  const out: Worn = { clothes: [], extras: [], unseen: [] }, tops = items.filter(i => i.category === "tops" && cutOf(i)), top = Math.max(-1, ...tops.map(i => LAYER[slotOf(i)] ?? 0)), floor = -0.818;
  for (const i of items) {
    const c = cutOf(i), s = slotOf(i), l = LAYER[s] ?? 0; if (!c) { const e = EXTRA[i.subcategory]; if (e) out.extras.push({ id: i.id, kind: e, colour: i.colour }); else if (i.category !== "basics") out.unseen.push(i); continue; }
    const over = i.category === "tops" ? tops.filter(t => (LAYER[slotOf(t)] ?? 0) > l).length : 0, tall = c.model === "biker" || c.model === "boots", bottom = items.some(x => slotOf(x) === "bottom" && x.subcategory !== "Shorts");
    // A picture of the front goes on the chest when the piece has a print and the photo is the user's own.
    const print = i.category === "tops" && !i.sample_key && imageOf(i) && ["graphic", "check", "floral", "stripe", "animal", "geometric"].includes(i.pattern) && !["outer"].includes(s) ? `${imageOf(i)}?w=768` : undefined;
    out.clothes.push({ id: i.id, model: c.model, dye: i.colour, keep: c.keep, flat: c.flat, rough: c.rough, shine: c.shine, layer: l, press: over ? Math.min(0.9, 0.62 + over * 0.14) : 0, print, room: s === "shoes" || c.model === "hoodie" ? 0 : i.subcategory === "Baggy jeans" ? 0.021 : ROOM[i.fit] ?? 0, ...(c.model === "coat" ? { room: Math.max(0.012, ROOM[i.fit] ?? 0), cut: who === "man" ? -0.285 : -0.32 } : {}), ...(tall && bottom ? { shaft: floor + 0.058 } : {}), ...(i.subcategory === "Shorts" ? { cut: who === "man" ? -0.3 : -0.36 } : {}), ...(s === "bottom" && top >= 0 ? { waist: who === "man" ? 0.06 : -0.02 } : {}) });
  }
  // The figure is never undressed: a plain grey layer stands in for a missing top or bottom. A photo already shows its own clothes.
  if (!photo) { const has = (...s: Slot[]) => items.some(i => cutOf(i) && s.includes(slotOf(i))); if (!has("bottom")) out.clothes.push({ id: "plain-bottom", model: "trousers", dye: "#a3a09a", layer: 1, press: 0.55, rough: 0.95, waist: who === "man" ? 0.06 : -0.02 }); if (!has("base", "shirt", "mid")) out.clothes.push({ id: "plain-top", model: "tee", dye: "#bdbab4", flat: true, layer: 2, press: has("outer") ? 0.76 : 0 }); }
  return { ...out, clothes: out.clothes.sort((a, b) => a.layer - b.layer) };
}
