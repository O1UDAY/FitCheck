import table from "../../../rules/people.json";
import { slotOf } from "../items";
import { family } from "./colour";
import type { Bit } from "./taste";
/** What many different people wear together. The table was counted from photos of real outfits (Fashionpedia, CC BY 4.0) and holds only how often two marks meet, compared with chance.
 *  Nothing about a single person or photo is in it. The same counting is used for people on this site who agreed to share. */
type Worn = Pick<Bit, "category" | "subcategory" | "colour">;
/** Log of how much more often than by chance two things are worn together. Above 0 is more often. */
export type Pairs = Record<string, number>;
/** The photos name fewer kinds than the wardrobe does. Kinds that they cannot tell apart share a name, and the rest are left out. */
const AS: Record<string, string> = { "T-shirt": "T-shirt", "Polo shirt": "Polo shirt", Shirt: "Shirt", Sweater: "Sweater", Cardigan: "Cardigan", Hoodie: "Hoodie", Blazer: "Blazer", "Leather jacket": "Leather jacket", Bomber: "Bomber", Puffer: "Puffer", Jacket: "Jacket", Overshirt: "Jacket", Coat: "Coat", Jeans: "Jeans", "Baggy jeans": "Baggy jeans", Trousers: "Trousers", Chinos: "Trousers", "Formal pants": "Trousers", "Cargo pants": "Cargo pants", Joggers: "Joggers", Shorts: "Shorts" };
const EXTRA: Record<string, string> = { Watch: "Watch", Sunglasses: "Glasses", Cap: "Hat", Beanie: "Hat", Belt: "Belt", Bag: "Bag", Scarf: "Scarf", Tie: "Tie" };
type Mark = { role: string; type?: string; colour: string; name: string };
const known = new Map<string, Mark | null>();
function markOf(i: Worn): Mark | null {
  const k = `${i.category}|${i.subcategory}|${i.colour}`; let m = known.get(k); if (m !== undefined) return m;
  const slot = slotOf(i as Bit), role = i.category === "accessories" ? EXTRA[i.subcategory] : i.category === "tops" ? (slot === "mid" ? "mid" : slot === "outer" ? "out" : "in") : i.category === "bottoms" ? "bottom" : i.category === "footwear" ? "shoes" : undefined;
  m = role ? { role, type: i.category === "accessories" || role === "shoes" ? undefined : AS[i.subcategory], colour: family(i.colour), name: i.subcategory } : null; if (known.size > 5000) known.clear(); known.set(k, m); return m;
}
/** Suits, sets and the light in a photo make two pieces look like the same colour. So that counts only up to here, or everything would end up in one colour. */
const SAME = 0.3;
/** The pull of what is known, so that a clear pair gets close to 1. */
const PULL = 2.5;
type Rel = [rel: string, a: string, b: string, weight: number];
/** How two pieces meet: colour with colour, kind with kind, and kind with colour. */
function relations(x: Mark, y: Mark): Rel[] {
  if (x.role === y.role) return []; const [a, b] = x.role < y.role ? [x, y] : [y, x], r = `${a.role}~${b.role}`, out: Rel[] = [["c" + r, a.colour, b.colour, 1]];
  // Watches and belts have no kind of their own, so the piece itself is the kind.
  const ta = a.type, tb = b.type; if (ta && tb) out.push(["t" + r, ta, tb, 1]); if (ta) out.push(["x" + r, ta, b.colour, 0.5]); if (tb) out.push(["y" + r, a.colour, tb, 0.5]); return out;
}
const key = (r: Rel) => `${r[0]}|${r[1]}+${r[2]}`;
/** Counts what is worn together. Every person weighs the same, however many outfits they have. */
export function countPairs(people: Worn[][][], { smooth, least = 1, expected = 0 }: { smooth: number; /** How many different people must wear a pair before it counts. */ least?: number; /** A pair that would be expected this often by chance, but is rarer, counts as well. */ expected?: number }): Pairs {
  const total = new Map<string, number>(), left = new Map<string, number>(), right = new Map<string, number>(), both = new Map<string, { r: Rel; w: number; who: number }>(), up = (m: Map<string, number>, k: string, w: number) => m.set(k, (m.get(k) ?? 0) + w);
  for (const outfits of people) { const mine = new Set<string>(), w = 1 / Math.max(1, outfits.length); for (const o of outfits) { const m = o.map(markOf).filter(x => !!x); for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) for (const r of relations(m[i], m[j])) { const k = key(r), e = both.get(k) ?? { r, w: 0, who: 0 }; e.w += w; if (!mine.has(k)) { mine.add(k); e.who++; } both.set(k, e); up(total, r[0], w); up(left, `${r[0]}|${r[1]}`, w); up(right, `${r[0]}|${r[2]}`, w); } } }
  const out: Pairs = {}, odds = (r: Rel) => ((left.get(`${r[0]}|${r[1]}`) ?? 0) * (right.get(`${r[0]}|${r[2]}`) ?? 0)) / total.get(r[0])!, note = (r: Rel, seen: number) => { const chance = odds(r), raw = Math.round(Math.log((seen + smooth) / (chance + smooth)) * 100) / 100, v = r[0][0] === "c" && r[1] === r[2] ? Math.min(SAME, raw) : raw; if (Math.abs(v) >= 0.1) out[key(r)] = v; };
  for (const { r, w, who } of both.values()) if (who >= least || (expected && odds(r) >= expected)) note(r, w);
  // A pair that never happens although both sides are common says something too.
  if (expected) for (const [rel] of total) { const A = [...left.keys()].filter(k => k.startsWith(rel + "|")), B = [...right.keys()].filter(k => k.startsWith(rel + "|")); for (const a of A) for (const b of B) { const r: Rel = [rel, a.slice(rel.length + 1), b.slice(rel.length + 1), 1]; if (!both.has(key(r)) && odds(r) >= expected) note(r, 0); } }
  return out;
}
/** The table is nested to stay small: relation, first mark, second mark. */
const PHOTOS: Pairs = Object.fromEntries(Object.entries(table.pairs as Record<string, Record<string, Record<string, number>>>).flatMap(([rel, A]) => Object.entries(A).flatMap(([a, B]) => Object.entries(B).map(([b, v]) => [`${rel}|${a}+${b}`, v]))));
/** Answers that were worked out before. The same few pieces meet in thousands of outfits. */
const met = new WeakMap<Pairs, WeakMap<Mark, WeakMap<Mark, number>>>();
/** How much a piece fits with one other piece, for real people. 0 when nothing is known. */
function meet(a: Mark, b: Mark, m: Pairs) {
  let t = met.get(m); if (!t) met.set(m, (t = new WeakMap())); let row = t.get(a); if (!row) t.set(a, (row = new WeakMap())); let z = row.get(b);
  if (z === undefined) { z = 0; for (const r of relations(a, b)) z += (m[key(r)] ?? 0) * r[3]; row.set(b, z); } return z;
}
/** From -1, rarely worn together, to 1, often. People here who agreed to share count as much as the photos. */
export function together(pieces: Worn[], crowd?: Pairs) { const m = pieces.map(markOf).filter(x => !!x); let z = 0, n = 0; for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) if (m[i].role !== m[j].role) { z += meet(m[i], m[j], PHOTOS) + (crowd ? meet(m[i], m[j], crowd) : 0); n++; } return n ? Math.tanh((PULL * z) / n) : 0; }
/** The same for one more piece with the ones that are already on. */
export function joins(piece: Worn, on: Worn[], crowd?: Pairs) { const p = markOf(piece); if (!p) return 0; let z = 0, n = 0; for (const o of on) { const m = markOf(o); if (m && m.role !== p.role) { z += meet(p, m, PHOTOS) + (crowd ? meet(p, m, crowd) : 0); n++; } } return n ? Math.tanh((PULL * z) / n) : 0; }
const SAY = 0.25, say = (m: Mark) => `${m.colour} ${m.role === "shoes" ? "shoes" : m.name === "T-shirt" ? m.name : m.name.toLowerCase()}`;
/** The two pieces that people most often wear together, in words. */
export function oftenWorn(pieces: Worn[], crowd?: Pairs): string | null { const m = pieces.map(markOf).filter(x => !!x); let best: [number, string] | null = null; for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { const z = meet(m[i], m[j], PHOTOS) + (crowd ? meet(m[i], m[j], crowd) : 0); if (z > SAY && (!best || z > best[0])) best = [z, `${say(m[i])} with ${say(m[j])}`]; } return best && best[1]; }
export const PHOTO_COUNT = table.outfits;
