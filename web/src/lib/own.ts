import { CATEGORY_NAMES, type Category, type Item } from "./items";
import { family, lch } from "./style/colour";
import { generate } from "./style/score";
/** Answers about the clothes someone owns: is there one like this, what is worn, and what is missing. */
const KIN = [["T-shirt", "Polo shirt", "Inner layer"], ["Shirt", "Overshirt"], ["Sweater", "Sweatshirt", "Hoodie", "Cardigan"], ["Jacket", "Bomber", "Leather jacket", "Rain jacket", "Puffer", "Coat"], ["Jeans", "Baggy jeans"], ["Trousers", "Chinos", "Formal pants", "Cargo pants"], ["Sneakers", "Running shoes"], ["Boots", "Hiking boots"], ["Loafers", "Formal shoes"], ["Cap", "Beanie"], ["Chain", "Bracelet", "Ring"]];
export type Wanted = { category: Category; subcategory: string; colour: string | null; pattern?: string };
export type Match = { item: Item; level: "same" | "close"; why: string };
const far = (a: string, b: string) => { const p = lch(a), q = lch(b); return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b); };
/** "same" is the same type in nearly the same colour. "close" differs in one of the two. */
export function lookFor(items: Item[], w: Wanted): Match[] {
  const kin = KIN.find(k => k.includes(w.subcategory)) ?? [];
  return items.filter(i => i.category === w.category && (i.subcategory === w.subcategory || kin.includes(i.subcategory))).flatMap(item => {
    const type = item.subcategory === w.subcategory, d = w.colour ? Math.min(far(item.colour, w.colour), ...item.colours.map(c => far(c, w.colour!) + 14)) : 0, shade = d < 16 || (!!w.colour && family(item.colour) === family(w.colour) && d < 24);
    if (type && shade) { const plain = !w.pattern || w.pattern === item.pattern; return [{ item, d, level: plain ? "same" as const : "close" as const, why: plain ? (w.colour ? "Same type, same colour" : "Same type") : `Same type and colour, but ${item.pattern}` }]; }
    if (type && d < 42) return [{ item, d: d + 30, level: "close" as const, why: `Same type, in ${family(item.colour)}` }];
    if (!type && shade) return [{ item, d: d + 40, level: "close" as const, why: `Same colour, but a ${item.subcategory.toLowerCase()}` }];
    return [];
  }).sort((a, b) => Number(b.level === "same") - Number(a.level === "same") || a.d - b.d).map(({ item, level, why }) => ({ item, level, why }));
}
/** Situations most wardrobes should cover. */
const DAYS: { name: string; feels: number; activity: string; facts?: Record<string, number> }[] = [
  { name: "A hot day", feels: 34, activity: "sightseeing" }, { name: "A mild day", feels: 18, activity: "sightseeing" }, { name: "A cold day", feels: 3, activity: "sightseeing" }, { name: "Rain", feels: 16, activity: "sightseeing", facts: { rain_mm: 12 } },
  { name: "The office", feels: 20, activity: "business" }, { name: "A formal event", feels: 20, activity: "formal event" }, { name: "Dinner out", feels: 20, activity: "dinner" }, { name: "Exercise", feels: 20, activity: "gym" },
];
export function insights(items: Item[], today = new Date()) {
  const worn = items.filter(i => i.category !== "basics"), months = (d: string) => (today.getTime() - new Date(d).getTime()) / 2.63e9, priced = items.filter(i => i.price != null && Number(i.price) > 0);
  const per = priced.filter(i => i.wear_count > 0).map(item => ({ item, each: Number(item.price) / item.wear_count })).sort((a, b) => a.each - b.each);
  return {
    total: items.reduce((s, i) => s + i.quantity, 0), value: priced.reduce((s, i) => s + Number(i.price) * i.quantity, 0), priced: priced.length, per,
    kinds: (Object.keys(CATEGORY_NAMES) as Category[]).map(c => ({ category: c, n: items.filter(i => i.category === c).reduce((s, i) => s + i.quantity, 0) })).filter(k => k.n),
    colours: [...worn.reduce((m, i) => m.set(family(i.colour), [...(m.get(family(i.colour)) ?? []), i]), new Map<string, Item[]>())].map(([name, l]) => ({ name, n: l.length, hex: l[0].colour })).sort((a, b) => b.n - a.n),
    away: items.filter(i => i.laundry === "away"), wash: items.filter(i => i.laundry === "dirty" || i.laundry === "washing"),
    /** Never worn, or not for half a year. New pieces get a month before they count. */
    idle: worn.filter(i => (i.last_worn ? months(i.last_worn) >= 6 : i.wear_count === 0 && months(i.created_at) >= 1)).sort((a, b) => (a.last_worn ?? "").localeCompare(b.last_worn ?? "")),
    most: worn.filter(i => i.wear_count > 0).sort((a, b) => b.wear_count - a.wear_count).slice(0, 6),
    // Laundry and pieces that are away do not count against the wardrobe: this is about what is owned.
    days: DAYS.map(d => { const r = generate(worn.map(i => ({ ...i, laundry: "clean" as const })), { feels: d.feels, facts: d.facts ?? {}, activity: d.activity }, { limit: 1 }), bad = r.outfits[0]?.warnings ?? []; return { name: d.name, ok: r.outfits.length > 0, ids: r.outfits[0]?.ids ?? [], missing: r.outfits.length ? bad : r.gaps.map(g => g.missing) }; }),
  };
}
