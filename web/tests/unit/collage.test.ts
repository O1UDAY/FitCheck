import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lay, STOCK, TALL, wornWith, type Extra } from "@/lib/collage";
import { slotOf, type Item } from "@/lib/items";
import { KINDS } from "@/lib/style/ideas";
import { item } from "./kit";
const cat = { layer: "tops", top: "tops", bottom: "bottoms", shoes: "footwear" } as const;
const tee = item({ name: "Tee", subcategory: "T-shirt" }), knit = item({ name: "Knit", subcategory: "Sweater" }), coat = item({ name: "Coat", subcategory: "Coat" }), jeans = item({ name: "Jeans", category: "bottoms", subcategory: "Jeans" }), shoes = item({ name: "Shoes", category: "footwear", subcategory: "Sneakers" }), bag = item({ name: "Bag", category: "accessories", subcategory: "Bag" }), cap = item({ name: "Cap", category: "accessories", subcategory: "Cap" });
/** How much of the smaller box lies under the other one. */
const shared = (a: number[], b: number[]) => { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? (w * h) / Math.min(a[2] * a[3], b[2] * b[3]) : 0; };
describe("an outfit on a canvas", () => {
  it("shows every piece whole, inside the canvas and beside the others", () => {
    for (const l of [[tee, jeans, shoes], [tee, jeans, shoes, bag, cap], [coat, tee, jeans, shoes], [coat, tee, jeans, shoes, bag, cap], [coat, knit, tee, jeans, shoes, bag]] as Item[][]) {
      const all = lay(l); expect(all.map(([i]) => i.name).sort()).toEqual(l.map(i => i.name).sort());
      for (const [i, [x, y, w, h]] of all) { expect(x >= 0 && y >= 0 && x + w <= 100 && y + h <= 100, i.name).toBe(true); }
      for (const [n, [i, a]] of all.entries()) for (const [o, b] of all.slice(n + 1)) expect(shared(a, b), `${i.name} and ${o.name}`).toBeLessThan(0.3);
    }
  });
  it("puts tops above, and shoes at the bottom left", () => { const at = Object.fromEntries(lay([shoes, jeans, tee]).map(([i, b]) => [slotOf(i), b])); expect(at.base[1]).toBeLessThan(at.bottom[1]); expect(at.shoes[0]).toBeLessThan(at.bottom[0]); expect(at.shoes[1]).toBeGreaterThan(at.base[1] + at.base[3] / 2); expect(TALL).toBe(1.25); });
  it("still finds room when there are two of a kind", () => { const [a, b] = lay([tee, jeans, item({ name: "Other", category: "bottoms", subcategory: "Chinos" })]).map(x => x[1]); expect(a).not.toEqual(b); });
});
it("has a photo for every kind that can be suggested", () => { for (const [g, types] of Object.entries(KINDS)) for (const t of [...types, ...(g === "layer" ? ["T-shirt", "Shirt"] : [])]) expect(existsSync(`public/shop/${STOCK[t]?.file}.webp`), t).toBe(true); });
it("puts the suggested piece in the right place among your own", () => {
  const own = [tee, knit, jeans, shoes], x = (group: Extra["group"], type: string, mine = null as Extra["own"]): Extra => ({ group, type, category: cat[group], hex: "#232c45", own: mine }), names = (e: Extra) => wornWith(own, e).map(i => i.name);
  expect(names(x("layer", "Coat"))).toEqual(["Tee", "Knit", "Jeans", "Shoes", "Coat"]); expect(names(x("top", "Shirt"))).toEqual(["Jeans", "Shoes", "Shirt"]); expect(names(x("bottom", "Chinos"))).toEqual(["Tee", "Knit", "Shoes", "Chinos"]); expect(names(x("shoes", "Boots"))).toEqual(["Tee", "Knit", "Jeans", "Boots"]);
  expect(names(x("bottom", "Chinos", item({ name: "My chinos", category: "bottoms", subcategory: "Chinos" })))).toContain("My chinos");
});
