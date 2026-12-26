/** Garment vocabulary shared by the interface, the server and the scoring code. */
export type Category = "tops" | "bottoms" | "footwear" | "accessories" | "basics";
export type Slot = "base" | "shirt" | "mid" | "outer" | "bottom" | "shoes" | "head" | "eyes" | "neck" | "wrist" | "hand" | "waist" | "gloves" | "jewellery" | "umbrella" | "basic";

export type Item = {
  id: string; name: string; category: Category; subcategory: string; colour: string; colours: string[]; pattern: string; fabric: string; brand: string; size: string; fit: string;
  seasons: string[]; style_tags: string[]; price: number | null; purchase_date: string | null; wear_count: number; last_worn: string | null; favourite: boolean; notes: string;
  original_file: string | null; cutout_file: string | null; model_file: string | null; anchors: Anchors | null; sample_key: string | null; /** Points set by hand, for the outfit builder. */ studio: Cloth | null; back_file: string | null; back_photo: string | null;
  warmth: number | null; waterproof: boolean | null; windproof: boolean | null; breathability: number | null; formality: number | null; activities: string[];
  weight_g: number | null; volume_l: number | null; rewear_limit: number | null; laundry: "clean" | "dirty" | "washing" | "away" | "stored" | "gone"; away_note: string; preloved: boolean; gone_on: string | null; quantity: number; created_at: string;
};
/** `cut` says which part of the photo the cutout came from, so it can be opened again on the photo. */
export type Cloth = { from: Anchors; single: boolean; cut: { turn: number; crop: { x: number; y: number; w: number; h: number }; box: [number, number, number, number] } | null };
/** Points on the garment picture, each as a fraction of its width and height. */
export type Anchors = Record<string, [number, number]>;

type Def = { slot: Slot; warmth: number; breath: number; formal: number; g: number; l: number; rewear: number; water?: boolean; wind?: boolean };
const d = (slot: Slot, warmth: number, breath: number, formal: number, g: number, l: number, rewear: number, x: Partial<Def> = {}): Def => ({ slot, warmth, breath, formal, g, l, rewear, ...x });
export const TYPES: Record<Category, Record<string, Def>> = {
  tops: {
    "T-shirt": d("base", 1, 5, 2, 170, 0.8, 1), "Shirt": d("shirt", 1, 4, 4, 230, 1.2, 2), "Polo shirt": d("base", 1, 4, 3, 220, 1, 1), "Inner layer": d("base", 2, 4, 1, 160, 0.7, 1),
    "Sweater": d("mid", 3, 3, 3, 450, 2.8, 4), "Sweatshirt": d("mid", 2, 3, 2, 480, 2.8, 3), "Hoodie": d("mid", 3, 3, 1, 620, 3.8, 3), "Cardigan": d("mid", 2, 4, 3, 420, 2.5, 4), "Overshirt": d("mid", 2, 3, 2, 450, 2.2, 4),
    "Blazer": d("outer", 2, 3, 4, 650, 3.5, 6), "Jacket": d("outer", 3, 3, 2, 750, 4, 10, { wind: true }), "Bomber": d("outer", 3, 2, 2, 750, 4, 10, { wind: true }), "Leather jacket": d("outer", 3, 1, 2, 1500, 5.5, 20, { wind: true }), "Rain jacket": d("outer", 2, 2, 2, 380, 1.6, 20, { water: true, wind: true }), "Puffer": d("outer", 5, 2, 1, 700, 7, 15, { wind: true }), "Coat": d("outer", 5, 2, 4, 1600, 8, 15, { wind: true }),
  },
  bottoms: { "Jeans": d("bottom", 2, 2, 2, 650, 2.4, 4), "Baggy jeans": d("bottom", 2, 2, 1, 800, 3, 4), "Trousers": d("bottom", 2, 3, 4, 420, 1.8, 3), "Cargo pants": d("bottom", 2, 3, 1, 600, 2.4, 3), "Chinos": d("bottom", 1, 3, 3, 430, 1.8, 3), "Joggers": d("bottom", 2, 4, 1, 400, 2.2, 2), "Shorts": d("bottom", 0, 5, 1, 230, 1, 2), "Formal pants": d("bottom", 2, 3, 5, 420, 1.8, 3) },
  footwear: { "Sneakers": d("shoes", 2, 3, 2, 850, 5, 30), "Running shoes": d("shoes", 1, 4, 1, 560, 4.5, 30), "Loafers": d("shoes", 1, 2, 4, 800, 4, 30), "Boots": d("shoes", 4, 2, 2, 1400, 8, 30, { wind: true }), "Hiking boots": d("shoes", 4, 2, 1, 1200, 8, 30, { water: true, wind: true }), "Formal shoes": d("shoes", 1, 2, 5, 900, 4.5, 30), "Sandals": d("shoes", 0, 5, 1, 450, 2, 30) },
  accessories: {
    "Watch": d("wrist", 0, 5, 3, 80, 0.1, 99), "Sunglasses": d("eyes", 0, 5, 2, 60, 0.4, 99), "Cap": d("head", 0, 4, 1, 90, 0.9, 10), "Beanie": d("head", 3, 3, 1, 80, 0.4, 10), "Belt": d("waist", 0, 5, 3, 180, 0.4, 99), "Chain": d("jewellery", 0, 5, 2, 40, 0.1, 99), "Bracelet": d("jewellery", 0, 5, 2, 30, 0.1, 99), "Ring": d("jewellery", 0, 5, 3, 10, 0.1, 99),
    "Bag": d("hand", 0, 5, 3, 900, 6, 99), "Scarf": d("neck", 3, 3, 3, 220, 1.2, 10), "Tie": d("neck", 0, 5, 5, 60, 0.2, 10), "Gloves": d("gloves", 3, 2, 2, 90, 0.4, 10), "Umbrella": d("umbrella", 0, 5, 3, 350, 0.9, 99, { water: true }),
  },
  basics: { "Underwear": d("basic", 0, 5, 1, 60, 0.15, 1), "Socks": d("basic", 1, 4, 2, 50, 0.15, 1), "Bra": d("basic", 0, 5, 1, 90, 0.3, 3), "Sleepwear": d("basic", 1, 4, 1, 350, 1.6, 4) },
};
const FALLBACK: Record<Category, Def> = { tops: TYPES.tops["T-shirt"], bottoms: TYPES.bottoms.Trousers, footwear: TYPES.footwear.Sneakers, accessories: TYPES.accessories.Belt, basics: TYPES.basics.Socks };
export const typeOf = (i: Pick<Item, "category" | "subcategory">) => TYPES[i.category]?.[i.subcategory] ?? FALLBACK[i.category];
/** Pulled over the head and closed, so it can also be worn with nothing visible under it. */
export const isPullover = (i: Pick<Item, "subcategory">) => ["Sweater", "Sweatshirt", "Hoodie"].includes(i.subcategory);
/** The piece that makes an outfit's top: a T-shirt or shirt, or else a pullover worn on its own. */
export const topOf = (on: Item[]) => on.find(i => ["base", "shirt"].includes(slotOf(i))) ?? on.find(isPullover);
export const slotOf = (i: Pick<Item, "category" | "subcategory">) => typeOf(i).slot;

/** Fills missing details with typical values for the garment type and says which ones are estimates. */
export function traits(i: Item) {
  const t = typeOf(i), est: string[] = [];
  const v = <T,>(name: string, own: T | null | undefined, typical: T) => { if (own == null) { est.push(name); return typical; } return own; };
  return {
    slot: t.slot, warmth: v("warmth", i.warmth, t.warmth), breath: v("breathability", i.breathability, t.breath), formal: v("formality", i.formality, t.formal), waterproof: v("waterproof", i.waterproof, !!t.water), windproof: v("windproof", i.windproof, !!t.wind),
    weight: v("weight", i.weight_g, t.g), volume: v("volume", i.volume_l == null ? null : Number(i.volume_l), t.l), rewear: v("rewear limit", i.rewear_limit, t.rewear), estimated: est,
  };
}
export const PATTERNS = ["plain", "stripe", "check", "floral", "graphic", "textured", "animal", "geometric"];
export const FITS = ["slim", "regular", "relaxed", "oversized", "baggy"];
export const SEASONS = ["spring", "summer", "autumn", "winter"];
export const STYLES = ["Casual", "College", "Streetwear", "Old money", "Minimalist", "Winter", "Summer", "Date", "Formal", "Party", "Travel"];
export const ACTIVITIES = ["sightseeing", "hiking", "beach", "gym", "business", "formal event", "dinner", "party", "travel", "relaxing", "snow sports"];
export const CATEGORY_NAMES: Record<Category, string> = { tops: "Tops", bottoms: "Bottoms", footwear: "Footwear", accessories: "Accessories", basics: "Basics" };
/** The small copy, for lists. */
export const thumbOf = (i: Parameters<typeof imageOf>[0]) => { const u = imageOf(i); return u.startsWith("/api/") ? u + "?w=512" : u; };
export const imageOf = (i: Pick<Item, "cutout_file" | "original_file"> & { sample_key?: string | null }) => (i.sample_key ? `/garments/${i.sample_key}.webp` : i.cutout_file || i.original_file ? `/api/files/${i.cutout_file || i.original_file}` : "");
