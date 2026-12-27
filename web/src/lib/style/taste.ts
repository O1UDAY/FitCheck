import { slotOf, type Item } from "../items";
import { family, lch, NEUTRAL } from "./colour";
import { joins, type Pairs } from "./people";
import { trendsIn } from "./trends";
/** A small model of one person's taste. It is a logistic regression over simple marks of an outfit, such as its colours, kinds and which of them are worn together.
 *  It learns from that person's own choices only, and is compared with random mixes from the same wardrobe. Without that, owning ten blue shirts would look like loving blue. */
export type Bit = Pick<Item, "category" | "subcategory" | "colour" | "pattern" | "fit">;
/** One choice. `age` is in days: older choices count less, because taste changes. */
export type Choice = { pieces: Bit[]; good: boolean; weight: number; age: number };
export type Model = { /** How many choices it has seen. */ n: number; w: Record<string, number> };
export type Taste = Model & { /** Suggested pieces that were turned down, as type|colour. */ skipped: string[]; /** What people here who agreed to share wear together. Only there once enough of them do. */ crowd?: Pairs };
const CORE = ["base", "shirt", "mid", "outer", "bottom", "shoes"], HALF_LIFE = 180, ROUNDS = 40, SLOW = 10;
const tone = (hex: string) => { const { L, C } = lch(hex); return C > 32 && !NEUTRAL.has(family(hex)) ? "bright" : L > 70 ? "light" : L < 34 ? "dark" : "mid"; };
type Marks = { solo: string[]; colour: string; type: string; slot: string };
const known = new Map<string, Marks>();
function marksOf(i: Bit): Marks {
  const k = `${i.category}|${i.subcategory}|${i.colour}|${i.pattern}|${i.fit}`; let m = known.get(k); if (m) return m;
  const slot = slotOf(i), colour = family(i.colour); m = { slot, colour, type: i.subcategory, solo: [`t:${i.subcategory}`, `c:${colour}`, `o:${slot}:${tone(i.colour)}`, `p:${i.pattern}`, ...(i.fit && slot !== "shoes" ? [`f:${i.fit}`] : [])] };
  if (known.size > 5000) known.clear(); known.set(k, m); return m;
}
/** Marks of an outfit with their strength. The size of the outfit makes no difference. */
export function marks(pieces: Bit[]): [string, number][] {
  const all = pieces.map(marksOf), core = all.filter(m => CORE.includes(m.slot)), on = core.length ? core : all, out: [string, number][] = [], one = 1 / Math.max(1, on.length), two = 0.8 / Math.max(1, (on.length * (on.length - 1)) / 2);
  for (const m of on) for (const s of m.solo) out.push([s, one]);
  for (let a = 0; a < on.length; a++) for (let b = a + 1; b < on.length; b++) { const x = on[a], y = on[b]; out.push([x.colour < y.colour ? `cc:${x.colour}+${y.colour}` : `cc:${y.colour}+${x.colour}`, two], [x.type < y.type ? `tt:${x.type}+${y.type}` : `tt:${y.type}+${x.type}`, two]); }
  return out;
}
/** Always the same numbers for the same choices. */
function dice(seed: number) { let s = seed; return (n: number) => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return Math.floor((s / 4294967296) * n); }; }
export function learn(choices: Choice[], wardrobe: Bit[]): Model {
  const use = choices.filter(c => c.pieces.length), n = use.length; if (!n) return { n: 0, w: {} };
  const at = (s: string[]) => wardrobe.filter(i => s.includes(slotOf(i))), tops = at(["base", "shirt", "mid"]), bottoms = at(["bottom"]), shoes = at(["shoes"]), roll = dice(7), names: string[] = [], index = new Map<string, number>(), rows: { x: [number, number][]; y: number; w: number }[] = [];
  const row = (p: Bit[], y: number, w: number) => rows.push({ y, w, x: marks(p).map(([k, v]) => { let i = index.get(k); if (i === undefined) { i = names.length; index.set(k, i); names.push(k); } return [i, v]; }) });
  for (const c of use) {
    const w = c.weight * 0.5 ** (Math.max(0, c.age) / HALF_LIFE); row(c.pieces, c.good ? 1 : 0, w);
    if (c.good && c.pieces.length > 1 && tops.length && bottoms.length && shoes.length) for (let i = 0; i < 2; i++) row([tops[roll(tops.length)], bottoms[roll(bottoms.length)], shoes[roll(shoes.length)]], 0, w * 0.4);
  }
  const w = new Float64Array(names.length); let bias = 0;
  for (let r = 0; r < ROUNDS; r++) { const step = 0.9 / (1 + r * 0.08); for (const e of rows) { let z = bias; for (const [i, v] of e.x) z += w[i] * v; const g = (e.y - 1 / (1 + Math.exp(-z))) * e.w * step; bias += g * 0.3; for (const [i, v] of e.x) w[i] += g * v - w[i] * step * 0.004; } }
  return { n, w: Object.fromEntries(names.map((k, i) => [k, Math.round(w[i] * 1000) / 1000]).filter(([, v]) => Math.abs(v as number) >= 0.02)) };
}
/** From -1, nothing like what this person picks, to 1. Stays near 0 until there are enough choices to go by. */
export function lean(m: Model | undefined, pieces: Bit[]) { if (!m?.n || !pieces.length) return 0; let z = 0; for (const [k, v] of marks(pieces)) z += (m.w[k] ?? 0) * v; return Math.tanh(z * 0.8) * (m.n / (m.n + SLOW)); }
const FEW = 5, CLEAR = 0.15, PATTERN: Record<string, string> = { stripe: "stripes", check: "checks", floral: "florals", graphic: "graphic prints", textured: "textured cloth", animal: "animal prints", geometric: "geometric patterns", plain: "plain pieces" };
const say = (k: string) => { const [kind, v] = k.split(":"); return kind === "t" ? (v === "T-shirt" ? v : v.toLowerCase()) : kind === "c" ? v : kind === "p" ? PATTERN[v] ?? v : kind === "f" ? `${v} fits` : ""; };
/** What it learned, in words. Empty until there are enough choices to say anything. */
export function learned(m: Model | undefined, max = 6) {
  const l = !m || m.n < FEW ? [] : Object.entries(m.w).filter(([k]) => say(k)).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0]));
  return { likes: l.filter(x => x[1] > CLEAR).slice(0, max).map(x => say(x[0])), skips: l.filter(x => x[1] < -CLEAR).slice(0, max).map(x => say(x[0])) };
}
/** The marks of this outfit that this person clearly likes. */
export function likedIn(m: Model | undefined, pieces: Bit[]) { return !m || m.n < FEW ? [] : [...new Set(pieces.flatMap(p => marksOf(p).solo))].filter(k => (m.w[k] ?? 0) > CLEAR && say(k)).sort((a, b) => m.w[b] - m.w[a]).slice(0, 2).map(say); }
export type Like = (piece: Bit, on: Item[]) => number;
/** How much better or worse a piece that is not owned fits this person and the season. A piece that was turned down never comes back until the taste is reset. */
export const liking = (t: Taste | undefined, date: string): Like => { const no = new Set(t?.skipped ?? []); return (p, on) => no.has(`${p.subcategory}|${p.colour}`) ? -Infinity : 0.2 * (0.7 * lean(t, [p]) + 0.3 * lean(t, [...on, p])) + (on.length ? 0.1 * joins(p, on, t?.crowd) : 0) + (trendsIn(date, [p]).length ? 0.04 : 0); };
