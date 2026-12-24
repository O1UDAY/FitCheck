import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { q } from "./db";
import { allOrNothing, dhash, saveOwnAsset } from "./files";
import { columns, type ItemInput } from "./items";

type S = [key: string, i: ItemInput];
const s = (key: string, name: string, category: ItemInput["category"], subcategory: string, colour: string, fabric: string, fit: string, seasons: string[], style_tags: string[], activities: string[], more: ItemInput = {}): S => [key, { name, category, subcategory, colour, fabric, fit, seasons, style_tags, activities, ...more }];
const ALL = ["spring", "summer", "autumn", "winter"], CITY = ["sightseeing", "travel", "relaxing"];
/** Original renders made for this project by tools/garments. */
export const SAMPLES: S[] = [
  s("coat", "Camel overcoat", "tops", "Coat", "#b0885a", "Wool", "relaxed", ["autumn", "winter"], ["Old money", "Minimalist", "Winter", "Date"], ["sightseeing", "business", "dinner", "formal event", "travel"]),
  s("leather", "Leather jacket", "tops", "Leather jacket", "#1f1e21", "Leather", "regular", ["autumn", "spring"], ["Streetwear", "College", "Casual"], ["sightseeing", "party", "dinner", "travel"]),
  s("blazer", "Navy blazer", "tops", "Blazer", "#2a3043", "Wool", "regular", ALL, ["Formal", "Old money", "Minimalist"], ["business", "formal event", "dinner"]),
  s("hoodie", "Grey marl hoodie", "tops", "Hoodie", "#8f9093", "Cotton fleece", "oversized", ["autumn", "winter"], ["Streetwear", "College", "Casual"], [...CITY, "gym", "hiking"]),
  s("knit", "Cream crew knit", "tops", "Sweater", "#ddd2bd", "Lambswool", "relaxed", ["autumn", "winter"], ["Old money", "Minimalist", "Winter", "Date"], [...CITY, "dinner", "business"], { pattern: "textured" }),
  s("shirt", "Blue Oxford shirt", "tops", "Shirt", "#a9c0dc", "Cotton", "regular", ALL, ["Formal", "Old money", "Minimalist", "College"], ["business", "formal event", "dinner", "sightseeing"]),
  s("tee", "White heavy tee", "tops", "T-shirt", "#ece9e2", "Cotton", "regular", ALL, ["Casual", "Streetwear", "Minimalist", "Summer"], [...CITY, "gym", "beach", "hiking"]),
  s("teeblack", "Black heavy tee", "tops", "T-shirt", "#26262a", "Cotton", "regular", ALL, ["Casual", "Streetwear", "Minimalist", "Party"], [...CITY, "gym", "party"]),
  s("jeans", "Wide indigo jeans", "bottoms", "Baggy jeans", "#3f587f", "Denim", "baggy", ALL, ["Streetwear", "College", "Casual"], [...CITY, "party", "dinner"]),
  s("trousers", "Charcoal trousers", "bottoms", "Trousers", "#4a4a4e", "Wool", "relaxed", ALL, ["Formal", "Old money", "Minimalist"], ["business", "formal event", "dinner", "sightseeing"], { formality: 5 }),
  s("cargo", "Olive cargos", "bottoms", "Cargo pants", "#6b6a4c", "Cotton twill", "baggy", ["autumn", "spring", "winter"], ["Streetwear", "Casual", "Travel"], [...CITY, "hiking"]),
  s("sneakers", "White sneakers", "footwear", "Sneakers", "#e8e6e1", "Leather", "regular", ALL, ["Casual", "Streetwear", "College", "Minimalist"], [...CITY, "party", "gym"]),
  s("boots", "Brown lace boots", "footwear", "Boots", "#5a3a26", "Leather", "regular", ["autumn", "winter"], ["Winter", "Casual", "Old money"], [...CITY, "hiking", "dinner"]),
  s("loafers", "Black loafers", "footwear", "Loafers", "#1d1a19", "Polished leather", "regular", ALL, ["Formal", "Old money", "Minimalist"], ["business", "formal event", "dinner"], { formality: 5 }),
  s("scarf", "Sage wool scarf", "accessories", "Scarf", "#8b8f86", "Wool", "regular", ["winter", "autumn"], ["Winter", "Old money"], []),
  s("beanie", "Oxblood beanie", "accessories", "Beanie", "#7c2f2c", "Rib knit", "regular", ["winter"], ["Winter", "Streetwear"], []),
  s("sunglasses", "Black sunglasses", "accessories", "Sunglasses", "#1b1513", "Acetate", "regular", ALL, ["Summer", "Casual"], []),
  s("watch", "Steel dress watch", "accessories", "Watch", "#c3c4c7", "Steel and leather", "regular", ALL, ["Formal", "Old money", "Minimalist"], []),
  s("bag", "Tan leather tote", "accessories", "Bag", "#8a5a37", "Leather", "regular", ALL, ["Old money", "Travel"], []),
];
const hashes = new Map<string, string | null>();
const hashOf = async (key: string, buf: Buffer) => { if (!hashes.has(key)) hashes.set(key, await dhash(buf)); return hashes.get(key)!; };
export async function addSamples(userId: string) {
  const have = new Set((await q<{ sample_key: string }>("select sample_key from items where user_id=$1 and sample_key is not null", [userId])).map(r => r.sample_key)), todo = SAMPLES.filter(([key]) => !have.has(key));
  const ready = await Promise.all(todo.map(async ([key, meta]) => {
    const buf = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public/garments", `${key}.webp`));
    return { key, meta, buf, hash: await hashOf(key, buf) };
  }));
  // Saved in list order, one by one, so the wardrobe always shows them the same way.
  for (const { key, meta, buf, hash } of ready) await allOrNothing(userId, async keep => {
    const f = await keep(saveOwnAsset(userId, "cutout", buf)), c = columns({ ...meta, notes: "Sample piece. The picture is a computer render, not a real garment." });
    await q(`insert into items(user_id,sample_key,cutout_file,phash,${c.names.join()}) values ($1,$2,$3,$4,${c.names.map((_, i) => "$" + (i + 5)).join()})`, [userId, key, f.id, hash, ...c.values]);
  });
  return todo.length;
}
