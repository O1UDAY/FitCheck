import { TYPES, type Category, type Item } from "./items";
export type WishRow = { id: string; list: string; name: string; category: Category; subcategory: string; colour: string; brand: string; price: number | null; currency: string; url: string; note: string; image_file: string | null; created_at: string };
/** Lets a wished piece take part in outfits next to real clothes. Its id shows that it is not owned. */
export const asItem = (w: WishRow): Item => ({
  id: `wish-${w.id}`, name: w.name, category: w.category, subcategory: TYPES[w.category][w.subcategory] ? w.subcategory : Object.keys(TYPES[w.category])[0], colour: w.colour, colours: [], pattern: "plain", fabric: "", brand: w.brand, size: "", fit: "regular", seasons: [], style_tags: [], price: w.price, purchase_date: null, wear_count: 0, last_worn: null, favourite: false, notes: "",
  original_file: null, cutout_file: w.image_file, model_file: null, anchors: null, sample_key: null, studio: null, back_file: null, back_photo: null, warmth: null, waterproof: null, windproof: null, breathability: null, formality: null, activities: [], weight_g: null, volume_l: null, rewear_limit: null, laundry: "clean", away_note: "", preloved: false, gone_on: null, quantity: 1, created_at: w.created_at,
});
/** A shop's own address in the link, for the button that leads there. */
export const shopOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
