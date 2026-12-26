import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { KINDS } from "@/lib/style/ideas";
import { wornWith, type Extra } from "@/lib/studio/combo";
import { GARMENT, kindOf } from "@/lib/studio/points";
import { STOCK } from "@/lib/studio/stock";
import type { Category } from "@/lib/items";
import { item } from "./kit";
const cat = { layer: "tops", top: "tops", bottom: "bottoms", shoes: "footwear" } as const;
it("has a photo with sound points for every kind that can be suggested", () => {
  for (const [g, types] of Object.entries(KINDS)) for (const t of [...types, ...(g === "layer" ? ["T-shirt", "Shirt"] : [])]) {
    const s = STOCK[t], kind = kindOf({ category: cat[g as keyof typeof cat] as Category, subcategory: t }); expect(s, t).toBeTruthy(); expect(existsSync(`public/shop/${s.file}.webp`), t).toBe(true);
    if (kind !== "shoes") expect(Object.keys(s.from).sort(), t).toEqual(Object.keys(GARMENT[kind]).sort()); for (const p of Object.values(s.from)) for (const n of p) expect(n >= 0 && n <= 1, t).toBe(true);
  }
});
it("puts the suggested piece in the right place among your own", () => {
  const tee = item({ name: "Tee", subcategory: "T-shirt" }), knit = item({ name: "Knit", subcategory: "Sweater" }), jeans = item({ name: "Jeans", category: "bottoms", subcategory: "Jeans" }), shoes = item({ name: "Shoes", category: "footwear", subcategory: "Sneakers" }), own = [tee, knit, jeans, shoes];
  const x = (group: Extra["group"], type: string, mine = null as Extra["own"]): Extra => ({ group, type, category: cat[group], hex: "#232c45", own: mine }), names = (e: Extra) => wornWith(own, e).map(i => i.name);
  expect(names(x("layer", "Coat"))).toEqual(["Tee", "Knit", "Jeans", "Shoes", "Coat"]); expect(names(x("top", "Shirt"))).toEqual(["Jeans", "Shoes", "Shirt"]); expect(names(x("bottom", "Chinos"))).toEqual(["Tee", "Knit", "Shoes", "Chinos"]); expect(names(x("shoes", "Boots"))).toEqual(["Tee", "Knit", "Jeans", "Boots"]);
  const chinos = item({ name: "My chinos", category: "bottoms", subcategory: "Chinos" }); expect(names(x("bottom", "Chinos", chinos))).toContain("My chinos"); expect(wornWith(own, null)).toEqual(own);
});
