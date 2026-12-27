import { isPullover, slotOf, topOf, traits, type Item, type Slot } from "../items";
import { family, paletteScore } from "./colour";
import { joins, oftenWorn, together } from "./people";
import { lean, likedIn, type Taste } from "./taste";
import { trendsIn } from "./trends";
import { applies, RULES, withOverrides, type Facts, type Match, type Overrides, type Rule } from "./rules";

export type Need = { feels: number | null; facts: Facts; activity: string; dress?: number | null; styles?: string[]; colours?: string[]; sensitivity?: number; overrides?: Overrides; accepted?: string[]; exclude?: string[];
  /** What to call the activity, when it is more specific than the tag on the clothes. */ label?: string; /** Allowed formality, instead of the one for the tag. */ band?: [number, number];
  /** Degrees added because of effort or time spent indoors. */ adjust?: number; indoor?: boolean; /** Combinations saved as favourites, from coreKey(). */ loved?: string[];
  /** What this person usually picks, and the day, which decides the season's trends. */ taste?: Taste; date?: string;
};
export type Candidate = { ids: string[]; key: string; score: number; parts: Record<string, number>; reasons: string[]; warnings: string[]; warmth: number; /** Rules this outfit does not meet. */ unmet?: string[]; style?: string };
export type Gap = { rule: string; label: string; why: string; missing: string };
type T = { item: Item } & ReturnType<typeof traits>;

const IS: Record<Item["laundry"], string> = { clean: "clean", dirty: "dirty", washing: "in the wash", away: "not with you", stored: "packed away", gone: "no longer yours" };
const CORE: Slot[] = ["base", "shirt", "mid", "outer", "bottom", "shoes"];
/** Below this many clean T-shirts and shirts, pullovers count as tops of their own. */
const FEW_TOPS = 3;
const fits = (t: T, m: Match) => t.slot === m.slot && (m.waterproof === undefined || t.waterproof === m.waterproof) && (m.windproof === undefined || t.windproof === m.windproof) && (m.minWarmth === undefined || t.warmth >= m.minWarmth) && (!m.activity || t.item.activities.includes(m.activity)) && (!m.types || m.types.includes(t.item.subcategory));
function meets(r: Rule, set: T[]) {
  const q = r.require;
  if (q.none) return !set.some(t => q.none!.includes(t.item.subcategory));
  if (q.any) return q.any.some(m => set.some(t => fits(t, m)));
  const inner = set.filter(t => q.slots!.includes(t.slot));
  if (q.minBreath) return inner.every(t => t.breath >= q.minBreath!);
  // Formal: smart bottom and shoes, plus a collared shirt or another smart top.
  return set.some(t => t.slot === "bottom" && t.formal >= q.minFormality!) && set.some(t => t.slot === "shoes" && t.formal >= q.minFormality!) && set.some(t => (t.slot === "shirt" || t.slot === "base") && t.formal >= q.minFormality!);
}
export const band = (feels: number) => RULES.warmth.find(b => feels < b.below)!;
const label = (n: string) => n.charAt(0).toLowerCase() + n.slice(1);

/** Shoes warm only the feet. A hat or scarf helps, but never replaces a jumper, so small pieces count for a third. */
const warmthOf = (set: T[]) => Math.round(set.reduce((s, t) => s + (t.slot === "shoes" ? 0 : CORE.includes(t.slot) ? t.warmth : t.warmth / 3), 0) * 10) / 10;
export const coreKey = (items: Item[]) => items.filter(i => CORE.includes(slotOf(i))).map(i => i.id).sort().join("|");
/** Keys of the saved outfits that are marked as favourites. */
export const lovedKeys = (outfits: { favourite: boolean; items: { id: string }[] }[], items: Item[]) => outfits.filter(o => o.favourite).map(o => coreKey(o.items.flatMap(x => items.find(i => i.id === x.id) ?? []))).filter(Boolean);
/** Everything about the need that does not depend on one outfit. */
function frame(need: Need) {
  const rules = withOverrides(need.overrides).filter(r => applies(r, { effort: 0, ...need.facts, activity: need.activity, feels: need.feels })), accepted = new Set(need.accepted ?? []);
  const hard = rules.filter(r => r.priority === "essential" && !accepted.has(r.id) && !(need.indoor && r.outdoor)), soft = rules.filter(r => !hard.includes(r));
  const [fLo, fHi] = need.dress ? [need.dress - 1, need.dress + 1] : need.band ?? RULES.formality[need.activity] ?? [1, 5];
  const feels = need.feels == null ? null : need.feels + (need.adjust ?? 0) - (need.sensitivity ?? 0) * RULES.degreesPerSensitivityStep, B = feels == null ? null : band(feels);
  return { rules, accepted, hard, soft, fLo, fHi, feels, B, coldNeed: !!B && feels! < RULES.essentialWarmthBelow && !accepted.has("warmth"), styles: new Set(need.styles ?? []), liked: new Set((need.colours ?? []).map(family)), loved: new Set(need.loved ?? []) };
}
type Frame = ReturnType<typeof frame>;
/** Sums up what an activity asks for. Small changes in the forecast leave it the same. */
export function signature(need: Need) {
  const f = frame(need);
  return JSON.stringify([need.label ?? need.activity, need.dress ?? null, f.fLo, f.fHi, f.B ? [f.B.below, f.feels! > RULES.avoidOverheatingAbove, f.coldNeed] : null, f.hard.map(r => r.id), f.soft.map(r => r.id), [...f.accepted].filter(id => id === "warmth" || f.rules.some(r => r.id === id)).sort(), [...f.styles].sort(), [...f.liked].sort(), !!need.indoor]);
}
/** Recommended or essential rules that no clean piece in the wardrobe can meet, with a note when a dirty one could. */
export function wants(items: Item[], need: Need) {
  const f = frame(need), all = items.filter(i => i.category !== "basics" && !need.exclude?.includes(i.id)).map(item => ({ item, ...traits(item) }));
  return f.rules.filter(r => r.require.any).flatMap(r => { const can = all.filter(t => r.require.any!.some(m => fits(t, m))); if (can.some(t => t.item.laundry === "clean")) return []; return [{ rule: r.id, label: r.label, missing: r.missing, essential: r.priority === "essential", note: can[0] ? `Your ${label(can[0].item.name)} would do, but it is marked as ${IS[can[0].item.laundry]}.` : "" }]; });
}
/** True when a piece is there because an essential rule needs it. */
export const isEssential = (item: Item, need: Need) => { const t = { item, ...traits(item) }; return CORE.includes(t.slot) || frame(need).rules.some(r => r.priority === "essential" && r.require.any?.some(m => fits(t, m))); };
const between = (v: number, lo: number, hi: number) => Math.max(0, lo - v, v - hi);

/** The most that taste, trends and what other people wear can move an outfit. Weather and occasion weigh more, so none of them can put someone in the wrong clothes. */
const TASTE = 10, TREND = 2, PEOPLE = 8;
/** Scores one outfit. Suggested, kept and hand-picked outfits all go through here, so their numbers and reasons can be compared. */
function rate(set: T[], f: Frame, need: Need): Candidate {
  const W = RULES.weights, B = f.B, name = need.label?.toLowerCase() ?? need.activity, all = set.filter(t => CORE.includes(t.slot)), core = all.length ? all : set, n = Math.max(1, core.length), warmth = warmthOf(set);
  const c = paletteScore(core.map(t => t.item.colour)), warnings: string[] = [], reasons: string[] = [], unmet: string[] = [];
  let weather = 1;
  if (B) { if (warmth < B.min) { weather -= Math.min(0.9, (B.min - warmth) * 0.22); warnings.push("May feel cold. Nothing warmer fits this outfit."); } if (warmth > B.max) { weather -= Math.min(0.9, (warmth - B.max) * 0.2); warnings.push("May feel too warm. Take a layer off if it does."); } }
  for (const r of f.rules) if (!meets(r, set)) { unmet.push(r.id); weather -= r.priority === "essential" ? 0.35 : 0.16; warnings.push(r.require.none ? `${r.label}: this outfit has ${set.find(t => r.require.none!.includes(t.item.subcategory))!.item.name}.` : `${r.label}: this outfit has no ${r.missing.replace(/^an? /, "")}.`); }
  const miss = core.reduce((s, t) => s + between(t.formal, f.fLo, f.fHi), 0) / n, spread = Math.max(...core.map(t => t.formal)) - Math.min(...core.map(t => t.formal));
  const formality = Math.max(0, 1 - miss * 0.7 - Math.max(0, spread - 2) * 0.25);
  const matchAct = core.filter(t => !t.item.activities.length || t.item.activities.includes(need.activity)).length / n;
  const shared = [...new Set(core.flatMap(t => t.item.style_tags))].map(s => [s, core.filter(t => t.item.style_tags.includes(s)).length] as const).sort((a, b) => b[1] - a[1])[0];
  const style = 0.5 * matchAct + 0.5 * (shared ? shared[1] / n : 0.4), loved = f.loved.has(coreKey(core.map(t => t.item)));
  const pref = loved ? 1 : (f.styles.size ? core.filter(t => t.item.style_tags.some(s => f.styles.has(s))).length / n : 0.6) * 0.6 + (f.liked.size ? Math.min(1, core.filter(t => f.liked.has(family(t.item.colour))).length / 2) : 0.6) * 0.3 + (core.some(t => t.item.favourite) ? 0.1 : 0);
  const bold = core.filter(t => !["plain", "textured"].includes(t.item.pattern)), pattern = bold.length <= 1 ? 1 : new Set(bold.map(t => t.item.pattern)).size < bold.length ? 0.35 : 0.6;
  const volume = core.filter(t => ["oversized", "baggy"].includes(t.item.fit)).length;
  const parts = { colour: c.score * W.colour, weather: Math.max(0, weather) * W.weather, style: style * W.style * (matchAct < 0.5 ? 0.5 : 1), formality: formality * W.formality, preference: Math.min(1, pref) * W.preference, pattern: (pattern - (volume > 2 ? 0.2 : 0)) * W.pattern, people: together(set.map(t => t.item), need.taste?.crowd) * PEOPLE, ...(need.taste?.n ? { taste: lean(need.taste, core.map(t => t.item)) * TASTE } : {}) } as Record<string, number>, trends = trendsIn(need.date, core.map(t => t.item)); if (trends.length) parts.trend = Math.min(TREND, trends.length * 1.2);
  reasons.push(`Colours: ${c.why}.`);
  if (B) reasons.push(`Warmth ${warmth} ${warmth < B.min ? "is low for" : warmth > B.max ? "is high for" : "suits"} a feels-like temperature near ${Math.round(need.feels!)}°C, which calls for ${B.min} to ${B.max}.`);
  for (const r of f.rules) if (meets(r, set)) { const t = set.find(x => r.require.any?.some(m => fits(x, m))); reasons.push(t ? `${r.why} Covered by the ${label(t.item.name)}.` : r.why); }
  if (shared && shared[1] >= Math.ceil(n * 0.6)) reasons.push(`${shared[1]} of ${n} pieces share the ${shared[0].toLowerCase()} style.`);
  if (matchAct === 1) reasons.push(`Every piece suits ${name}.`);
  if (loved) reasons.push("You marked this combination as a favourite.");
  if ((parts.taste ?? 0) > 2) { const l = likedIn(need.taste, core.map(t => t.item)); if (l.length) reasons.push(`You often choose ${l.join(" and ")}.`); }
  const often = oftenWorn(set.map(t => t.item), need.taste?.crowd); if (often) reasons.push(`People often wear ${often}.`);
  if (trends[0]) reasons.push(`In fashion this season: ${trends[0].name}.`);
  const smart = core.reduce((s, t) => s + t.formal, 0) / n, ids = set.map(t => t.item.id);
  return { ids, key: [...ids].sort().join("|"), score: Math.round(Object.values(parts).reduce((a, b) => a + b, 0) * 10) / 10, parts, reasons, warnings, warmth, unmet, style: shared && shared[1] / n >= 0.6 ? shared[0] : smart < 2 ? "Casual" : smart < 3.3 ? "Smart casual" : "Smart" };
}

/** Builds complete outfits from owned pieces, best first. Pieces are narrowed per slot before combining, so the full set of combinations is never built. */
export function generate(items: Item[], need: Need, { limit = 40, wide = false, pin = [] }: { limit?: number; wide?: boolean; /** Pieces that every outfit must contain. */ pin?: string[] } = {}): { outfits: Candidate[]; gaps: Gap[] } {
  const f = frame(need), { rules, hard, feels, B, styles, liked, fLo, fHi, coldNeed } = f, ex = new Set(need.exclude ?? []), banned = new Set(hard.flatMap(r => r.require.none ?? [])), pins = new Set(pin);
  const clean: T[] = items.filter(i => i.category !== "basics" && (pins.has(i.id) || (i.laundry === "clean" && !ex.has(i.id)))).map(item => ({ item, ...traits(item) })), all = clean.filter(t => pins.has(t.item.id) || !banned.has(t.item.subcategory)), fixed = all.filter(t => pins.has(t.item.id)), extra = fixed.filter(t => !CORE.includes(t.slot));
  const off = (t: T) => between(t.formal, fLo, fHi);
  const solo = (t: T) => (t.item.activities.includes(need.activity) ? 3 : 0) + (t.item.style_tags.some(s => styles.has(s)) ? 2 : 0) + (liked.has(family(t.item.colour)) ? 1 : 0) + (t.item.favourite ? 1 : 0) + lean(need.taste, [t.item]) * 2 - off(t) * 3 + (rules.some(r => r.require.any?.some(m => fits(t, m))) ? 4 : 0) - (feels != null && feels > 20 ? t.warmth : 0) - (feels != null && feels < 8 && t.slot !== "bottom" ? -t.warmth * 0.6 : 0);
  const N = wide ? 24 : 9;
  const pool = (s: Slot[]) => (fixed.some(t => s.includes(t.slot)) ? fixed : all).filter(t => s.includes(t.slot)).map(t => [solo(t), t] as const).sort((a, b) => b[0] - a[0] || a[1].item.id.localeCompare(b[1].item.id)).slice(0, N).map(x => x[1]);
  const under = pool(["base", "shirt"]), mids = pool(["mid"]), outers = pool(["outer"]), bottoms = pool(["bottom"]), shoes = pool(["shoes"]);
  // With few T-shirts and shirts, a jumper is also worn as the only top. Otherwise it stays a layer.
  const inner = under.length < FEW_TOPS && !fixed.some(t => ["base", "shirt"].includes(t.slot)) ? [...under, ...mids.filter(t => isPullover(t.item))] : under;
  const gaps: Gap[] = [];
  const lack = (rule: string, l: string, missing: string) => gaps.push({ rule, label: l, why: "Every outfit needs one.", missing });
  if (!inner.length) lack("have-top", "A top", "a clean T-shirt, shirt or jumper");
  const barred = hard.find(r => r.require.none?.length && clean.some(t => t.slot === "bottom"));
  if (!bottoms.length && barred) gaps.push({ rule: barred.id, label: barred.label, why: barred.why, missing: barred.missing });
  else if (!bottoms.length) lack("have-bottom", "A bottom", "clean trousers, jeans or shorts");
  if (!shoes.length) lack("have-shoes", "Shoes", "a pair of shoes");
  for (const r of hard) if (r.require.any ? !all.some(t => r.require.any!.some(m => fits(t, m))) : !meets(r, all)) gaps.push({ rule: r.id, label: r.label, why: r.why, missing: r.missing });
  if (gaps.length) return { outfits: [], gaps };

  const add = (slot: Slot, m: Match, base: T[]) => all.filter(t => t.slot === slot && fits(t, m)).map(t => [paletteScore([t.item.colour, ...base.map(b => b.item.colour)]).score + 0.15 * joins(t.item, base.map(b => b.item), need.taste?.crowd) + (t.item.favourite ? 0.05 : 0), t] as const).sort((a, b) => b[0] - a[0] || a[1].item.id.localeCompare(b[1].item.id))[0]?.[1];
  function build(core: T[]): Candidate | null {
    const set = [...core, ...extra];
    for (const r of rules) if (r.require.any && !meets(r, set)) for (const m of r.require.any) if (!CORE.includes(m.slot as Slot) && !extra.some(t => t.slot === m.slot)) { const t = add(m.slot as Slot, m, core); if (t) { set.push(t); break; } }
    for (const r of hard) if (!meets(r, set)) return null;
    if (coldNeed && warmthOf(set) < B!.min) return null;
    return rate(set, f, need);
  }

  // Layer the upper body first and keep the most promising stacks.
  const stacks: { set: T[]; rank: number }[] = [];
  for (const i of inner) for (const m of i.slot === "mid" ? [null] : fixed.some(t => t.slot === "mid") ? mids : [null, ...mids]) for (const o of fixed.some(t => t.slot === "outer") ? outers : [null, ...outers]) {
    if (m && i.slot === "shirt" && ["Hoodie", "Sweatshirt"].includes(m.item.subcategory)) continue;
    const set = [i, m, o].filter(Boolean) as T[], w = set.reduce((s, t) => s + t.warmth, 0) + 2;
    // Accessories can add at most about 9 points, so stacks far below the range can be dropped.
    if (coldNeed && w + 9 < B!.min) continue;
    const temp = B ? -Math.max(0, B.min - w) * 1.2 - Math.max(0, w - B.max) * 1.2 : m && o ? -2 : 0;
    stacks.push({ set, rank: paletteScore(set.map(t => t.item.colour)).score * 6 + temp + set.reduce((s, t) => s + solo(t), 0) / set.length });
  }
  stacks.sort((a, b) => b.rank - a.rank);
  const perInner = new Map<string, number>(), cap = wide ? 40 : 14, kept = stacks.filter(s => { const k = s.set[0].item.id, n = perInner.get(k) ?? 0; perInner.set(k, n + 1); return n < cap; }).slice(0, wide ? 400 : 110);
  const found: Candidate[] = [], seen = new Set<string>();
  for (const s of kept) for (const b of bottoms) for (const f of shoes) { const c = build([...s.set, b, f]); if (c && !seen.has(c.key)) { seen.add(c.key); found.push(c); } }
  if (!found.length) {
    return { outfits: [], gaps: [coldNeed ? { rule: "warmth", label: "Enough warmth", why: `It will feel like ${Math.round(need.feels!)}°C.`, missing: `layers that add up to a warmth of ${B!.min}. Add a warmer coat, jumper, hat or scarf` } : { rule: hard[0]?.id ?? "combination", label: hard[0]?.label ?? "A complete outfit", why: hard[0]?.why ?? "", missing: hard[0]?.missing ?? "pieces that work together" }] };
  }
  // In heat an outfit that is too warm is only offered when nothing cooler exists. Otherwise the packing step would have a jumper worn just to keep it out of the bag.
  if (B && feels! > RULES.avoidOverheatingAbove) { const cool = found.filter(c => c.warmth <= B.max); if (cool.length) found.splice(0, found.length, ...cool); }
  // A recommended "leave out" rule works the same way: the unwanted type is only offered when there is no other choice.
  for (const r of f.soft) if (r.require.none) { const good = found.filter(c => !c.unmet?.includes(r.id)); if (good.length) found.splice(0, found.length, ...good); }
  found.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
  return { outfits: diverse(found, limit, items), gaps: [] };
}
/** Keeps strong outfits without letting one top or one pair of trousers fill the list. The solver needs real alternatives. */
function diverse(list: Candidate[], limit: number, items: Item[]) {
  const by = new Map(items.map(i => [i.id, i])), out: Candidate[] = [], taken = new Set<string>(), pairs = new Set<string>();
  for (const c of list) { const on = c.ids.map(i => by.get(i)!), k = `${topOf(on)?.id}|${on.find(i => slotOf(i) === "bottom")?.id}`; if (!pairs.has(k) && out.length < limit * 0.6) { pairs.add(k); out.push(c); taken.add(c.key); } }
  const light = [...list].sort((a, b) => a.ids.length - b.ids.length || b.score - a.score);
  for (let i = 0; out.length < Math.min(limit, list.length) && i < list.length; i++) for (const c of [list[i], light[i]]) if (!taken.has(c.key) && out.length < limit) { taken.add(c.key); out.push(c); }
  return out.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));
}
/** Scores one fixed set of pieces, for outfits that were chosen, locked or kept from an earlier plan. */
export function judge(items: Item[], ids: string[], need: Need, chosen = true): Candidate {
  const set = ids.map(id => items.find(i => i.id === id)).filter(Boolean).map(i => ({ item: i!, ...traits(i!) })), c = rate(set, frame(need), need);
  return { ...c, ids, reasons: chosen ? ["You chose this outfit.", ...c.reasons] : c.reasons, warnings: [...c.warnings, ...set.filter(t => t.item.laundry !== "clean").map(t => `${t.item.name} is marked as ${IS[t.item.laundry]}.`)] };
}
