import { isPullover, slotOf, traits, TYPES, type Category, type Item, type Slot } from "../items";
import { family, lch, pairScore, paletteScore } from "./colour";
import type { Like } from "./taste";
/** Ideas for pieces that are not in the wardrobe. The same colour, layer and formality rules as for outfits, tried on the colours shops usually sell. */
const SHADES: [string, string][] = [["White", "#f4f3ef"], ["Cream", "#e6dcc6"], ["Light grey", "#b9babc"], ["Charcoal", "#4a4b4f"], ["Black", "#1b1b1d"], ["Navy", "#232c45"], ["Light blue", "#a9c0da"], ["Beige", "#c8b08c"], ["Brown", "#6a4630"], ["Olive", "#5d6140"], ["Dark green", "#23483a"], ["Burgundy", "#6b2230"], ["Pink", "#e3adb0"]];
export type Shade = { name: string; hex: string; why: string; score: number; own: Item | null };
export type Idea = { group: "layer" | "top" | "bottom" | "shoes"; type: string; category: Category; title: string; shades: Shade[] };
export type Buy = { type: string; category: Category; colour: string; hex: string; outfits: number; why: string };
/** Colours that each kind is commonly worn in. A white boot may match on paper, but few people look for one. */
const DARK = ["Black", "Navy", "Charcoal", "Brown", "Beige", "Olive"], IN: Record<string, string[]> = {
  outer: [...DARK, "Dark green"], Overshirt: [...DARK, "Cream", "Light grey"], Blazer: ["Navy", "Charcoal", "Black", "Beige", "Brown", "Light grey"], Jeans: ["Light blue", "Navy", "Black", "Charcoal", "Cream"], "Baggy jeans": ["Light blue", "Navy", "Black", "Charcoal", "Cream"], bottom: ["Black", "Charcoal", "Light grey", "Navy", "Beige", "Olive", "Brown", "Cream"],
  Sneakers: ["White", "Black", "Light grey", "Beige"], shoes: ["Black", "Brown", "Beige"], Shirt: ["White", "Light blue", "Cream", "Light grey", "Navy", "Black", "Olive", "Pink"],
};
export const shadeName = (hex: string) => SHADES.find(s => s[1] === hex.toLowerCase())?.[0] ?? "Other";
const palette = (type: string, c: Category) => { const l = IN[type] ?? IN[TYPES[c][type].slot]; return l ? SHADES.filter(([n]) => l.includes(n)) : SHADES; };
const CAP = 40, GOOD = 0.74, here = (i: Item) => i.laundry !== "gone" && i.category !== "basics", formal = (type: string, c: Category) => TYPES[c][type].formal;
/** Same kind of garment and the same colour name. */
const owned = (items: Item[], type: string, hex: string) => items.find(i => here(i) && (i.subcategory === type || (slotOf(i) === "base" && type === "T-shirt")) && family(i.colour) === family(hex) && Math.abs(lch(i.colour).L - lch(hex).L) < 22) ?? null;
/** Everything on show, but one piece never hides behind a better pair: the weakest pair counts too. */
function shadesFor(on: Item[], items: Item[], type: string, category: Category, max: number, skip?: string, like?: Like): (Shade & { rank: number })[] {
  const all = palette(type, category).filter(([, h]) => !skip || family(h) !== family(skip)).map(([name, hex]) => { const pairs = on.map(i => ({ i, p: pairScore(hex, i.colour) })).sort((a, b) => b.p.score - a.p.score); return { name, hex, score: paletteScore([hex, ...on.map(i => i.colour)]).score, why: `${name} with your ${pairs[0].i.name}`, own: owned(items, type, hex) }; }).filter(s => s.score >= GOOD).map(s => ({ ...s, rank: s.score + (like?.({ category, subcategory: type, colour: s.hex, pattern: "plain", fit: "" }, on) ?? 0) })).filter(s => s.rank > -1).sort((a, b) => b.rank - a.rank);
  // Three greys are no choice, so every colour name comes once.
  const out: (Shade & { rank: number })[] = [], seen = new Set<string>(); for (const s of all) { const f = family(s.hex); if (!seen.has(f) && out.length < max) { seen.add(f); out.push(s); } } return out;
}
export const KINDS: Record<Idea["group"], string[]> = { layer: ["Overshirt", "Cardigan", "Blazer", "Bomber", "Leather jacket", "Puffer", "Coat"], top: ["T-shirt", "Shirt", "Polo shirt", "Sweater", "Sweatshirt", "Hoodie", "Cardigan"], bottom: Object.keys(TYPES.bottoms), shoes: Object.keys(TYPES.footwear) };
const WARM = ["Sweater", "Sweatshirt", "Hoodie", "Cardigan", "Boots", "Hiking boots"], LIGHT = ["Shorts", "Sandals"], NOT_COLD = ["Overshirt", "Cardigan", "Blazer", "Rain jacket"], NOT_MILD = ["Puffer", "Coat"];
/** How far a kind may be from the smartness of the other pieces. Dress shoes and suit trousers need company that is closer. */
const suits = (type: string, c: Category, smart: number) => Math.abs(formal(type, c) - smart) <= (formal(type, c) >= 5 ? 2 : 2.6);
/** Every kind that would go with the clothes that are on: layers under and over them, and all other tops, bottoms and shoes. What would look out of place is named as well. */
export function goesWith(on: Item[], items: Item[], feels: number | null, like?: Like): { ideas: Idea[]; off: Record<Idea["group"], string[]> } {
  const core = on.filter(i => ["tops", "bottoms", "footwear"].includes(i.category)), has = (s: Slot) => core.find(i => slotOf(i) === s), mid = has("mid"), inner = has("base") ?? has("shirt"), top = inner ?? mid, low = has("bottom"), shoes = has("shoes"), ideas: Idea[] = [], off: Record<Idea["group"], string[]> = { layer: [], top: [], bottom: [], shoes: [] }; if (!top || core.length < 2) return { ideas, off };
  const hot = feels != null && feels >= 27, cold = feels != null && feels < 14;
  const push = (group: Idea["group"], type: string, category: Category, title: string, against: Item[], skip?: string) => { const shades = shadesFor(against, items, type, category, 3, skip, like).map(({ rank: _, ...s }) => (void _, s)); if (shades.length) ideas.push({ group, type, category, title, shades }); };
  const all = (group: Idea["group"], c: Category, rest: Item[], old?: Item, title = (t: string) => t, not: string[] = []) => {
    if (!rest.length) return; const smart = rest.reduce((s, i) => s + traits(i).formal, 0) / rest.length;
    // The kind that is worn now comes first, in other colours. The rest follow by how well they match in smartness.
    const near = (t: string) => Math.abs(formal(t, c) - smart) - (like ? 6 * Math.max(-0.2, like({ category: c, subcategory: t, colour: "#888888", pattern: "plain", fit: "" }, [])) : 0);
    const kinds = KINDS[group].filter(t => !not.includes(t) && !(hot && WARM.includes(t)) && !(cold && LIGHT.includes(t)) && !(group === "layer" && (cold ? NOT_COLD : NOT_MILD).includes(t))).sort((a, b) => Number(b === old?.subcategory) - Number(a === old?.subcategory) || near(a) - near(b));
    for (const t of kinds) if (t === old?.subcategory || suits(t, c, smart)) push(group, t, c, title(t), rest, t === old?.subcategory ? old.colour : undefined); else off[group].push(t);
  };
  // A collar shows above a jumper, but not neatly above a hoodie or sweatshirt.
  if (mid && !inner && !hot) for (const t of ["Sweater", "Cardigan"].includes(mid.subcategory) ? ["Shirt", "T-shirt"] : ["T-shirt"]) push("layer", t, "tops", `${t} under your ${mid.name}`, [mid, ...(low ? [low] : [])]);
  if (!has("outer") && !hot) all("layer", "tops", core, undefined, t => `${t} over your ${(mid ?? inner)!.name}`, mid ? ["Overshirt", "Cardigan"] : []);
  all("top", "tops", core.filter(i => i !== inner && i !== mid), top); all("bottom", "bottoms", core.filter(i => i !== low), low); all("shoes", "footwear", core.filter(i => i !== shoes), shoes);
  return { ideas, off };
}
const TRY: [string, Category][] = [["T-shirt", "tops"], ["Shirt", "tops"], ["Sweater", "tops"], ["Overshirt", "tops"], ["Jacket", "tops"], ["Coat", "tops"], ["Blazer", "tops"], ["Jeans", "bottoms"], ["Chinos", "bottoms"], ["Trousers", "bottoms"], ["Sneakers", "footwear"], ["Boots", "footwear"], ["Loafers", "footwear"]];
/** The kinds and colours that would make the most new outfits with the clothes already owned. Every kind comes once, so the list stays varied. */
export function worthAdding(items: Item[], max = 6, like?: Like): Buy[] {
  const mine = items.filter(here), pick = (s: Slot[], n: number) => mine.filter(i => s.includes(slotOf(i))).sort((a, b) => b.wear_count - a.wear_count || a.id.localeCompare(b.id)).slice(0, n), tops = [...pick(["base", "shirt"], 8), ...pick(["mid"], 8).filter(isPullover)], bottoms = pick(["bottom"], 7), shoes = pick(["shoes"], 5), layers = pick(["mid", "outer"], 40), inner = tops.filter(i => slotOf(i) !== "mid"), jumpers = tops.filter(i => slotOf(i) === "mid");
  if (!tops.length || !bottoms.length || !shoes.length) { const lack = [!tops.length && ["T-shirt", "tops"], !bottoms.length && ["Jeans", "bottoms"], !shoes.length && ["Sneakers", "footwear"]].filter(Boolean) as [string, Category][]; return lack.map(([type, category]) => { const s = mine.length ? shadesFor(mine.slice(0, 4), items, type, category, 1)[0] : undefined; return { type, category, colour: s?.name ?? (type === "Jeans" ? "Navy" : "White"), hex: s?.hex ?? (type === "Jeans" ? "#232c45" : "#f4f3ef"), outfits: 0, why: "Every outfit needs one, and you have none." }; }); }
  const f = new Map(mine.map(i => [i.id, traits(i).formal])), level = (i: Item) => f.get(i.id)!, sets: Item[][] = []; for (const t of tops) for (const b of bottoms) for (const s of shoes) sets.push([t, b, s]);
  const out: Buy[] = [];
  for (const [type, category] of TRY) {
    const slot = TYPES[category][type].slot, formality = formal(type, category), layer = slot === "outer" || type === "Overshirt"; let best: (Buy & { rank: number }) | null = null;
    const over = layer ? sets.filter((_, n) => n % Math.max(1, Math.ceil(sets.length / 90)) === 0) : [], share = layer ? sets.length / Math.max(1, over.length) : 1;
    const others = layer ? over : slot === "bottom" ? tops.flatMap(t => shoes.map(s => [t, s])) : slot === "shoes" ? tops.flatMap(t => bottoms.map(b => [t, b])) : bottoms.flatMap(b => shoes.flatMap(s => [[b, s], ...(slot === "mid" ? inner.filter(t => slotOf(t) === "base" || type === "Sweater") : jumpers.filter(m => type !== "Shirt" || m.subcategory === "Sweater")).map(m => [m, b, s])]));
    for (const [name, hex] of palette(type, category)) {
      if (owned(items, type, hex)) continue;
      let n = 0, sum = 0; const with_ = new Map<string, number>();
      for (const o of others) { if (layer && type === "Overshirt" && slotOf(o[0]) === "mid") continue; const levels = [formality, ...o.map(level)]; if (Math.max(...levels) - Math.min(...levels) > 2) continue; const p = paletteScore([hex, ...o.map(i => i.colour)]).score; if (p < GOOD) continue; n++; sum += p; for (const i of o) with_.set(i.id, (with_.get(i.id) ?? 0) + pairScore(hex, i.colour).score); }
      if (!n) continue; const outfits = Math.round(n * share), taste = like?.({ category, subcategory: type, colour: hex, pattern: "plain", fit: "" }, []) ?? 0, rank = taste < -1 ? -1 : outfits * (sum / n) * (1 + 2.5 * taste), goes = [...with_].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => mine.find(i => i.id === id)!.name);
      if (rank >= 0 && (!best || rank > best.rank)) best = { type, category, colour: name, hex, outfits, rank, why: `Goes with your ${goes.join(" and ")}.` };
    }
    // A kind that is missing altogether opens more than one more of the same.
    if (best) { const same = layer ? layers.filter(i => slotOf(i) === slot).length : mine.filter(i => slotOf(i) === slot).length; out.push({ ...best, outfits: best.outfits, rank: best.rank / (1 + same * 0.5) } as Buy); }
  }
  const slots = new Map<string, number>(); return (out as (Buy & { rank: number })[]).sort((a, b) => b.rank - a.rank).filter(b => { const k = `${b.category}${["Jacket", "Coat", "Blazer", "Overshirt"].includes(b.type) ? "+" : ""}`, n = slots.get(k) ?? 0; slots.set(k, n + 1); return n < 2; }).slice(0, max).map(({ rank: _, ...b }) => (void _, { ...b, outfits: Math.min(CAP, b.outfits) }));
}
