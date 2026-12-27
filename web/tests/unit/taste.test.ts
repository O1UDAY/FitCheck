import { describe, expect, it } from "vitest";
import type { Item } from "@/lib/items";
import { dayNeed, offer } from "@/lib/planner";
import { family } from "@/lib/style/colour";
import { goesWith, worthAdding } from "@/lib/style/ideas";
import { learn, learned, lean, liking, type Bit, type Choice } from "@/lib/style/taste";
import { seasonOn, SEASONS, trendsIn } from "@/lib/style/trends";
import { item } from "./kit";
const C = { white: "#f4f3ef", black: "#1b1b1d", navy: "#232c45", blue: "#a9c0da", beige: "#c8b08c", brown: "#6a4630", olive: "#5d6140", grey: "#b9babc", red: "#8b1f2b" };
const closet = () => [
  ...(["white", "black", "navy", "blue", "beige", "brown", "olive", "grey", "red"] as const).flatMap((c, i) => [item({ subcategory: i % 2 ? "Shirt" : "T-shirt", colour: C[c], pattern: i % 3 ? "plain" : "stripe" }), item({ subcategory: i % 2 ? "Sweater" : "Hoodie", colour: C[c], fit: i % 2 ? "regular" : "oversized" })]),
  ...(["black", "navy", "blue", "beige", "brown", "olive"] as const).map((c, i) => item({ category: "bottoms", subcategory: i % 2 ? "Baggy jeans" : "Chinos", colour: C[c], fit: i % 2 ? "baggy" : "slim" })),
  ...(["white", "black", "brown"] as const).map((c, i) => item({ category: "footwear", subcategory: i === 2 ? "Boots" : "Sneakers", colour: C[c] })),
];
/** People with a hidden taste. The model only sees which outfits they took. */
const PEOPLE: Record<string, (o: Item[]) => number> = {
  earthy: o => o.filter(i => ["brown", "beige", "olive"].includes(family(i.colour))).length,
  dark: o => o.filter(i => ["black", "navy"].includes(family(i.colour))).length - o.filter(i => family(i.colour) === "white").length,
  baggy: o => o.filter(i => ["baggy", "oversized"].includes(i.fit)).length * 1.5 - o.filter(i => i.subcategory === "Shirt").length,
  smart: o => o.filter(i => ["Shirt", "Chinos", "Boots"].includes(i.subcategory)).length,
};
let s = 99; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const outfits = (all: Item[]) => { const t = all.filter(i => i.category === "tops"), b = all.filter(i => i.category === "bottoms"), f = all.filter(i => i.category === "footwear"); return t.flatMap(x => b.flatMap(y => f.map(z => [x, y, z]))).map(o => [rnd(), o] as const).sort((a, c) => a[0] - c[0]).map(x => x[1]); };
/** Of two outfits the person has not been shown, how often the model picks the one they would like better. */
function right(taste: (o: Item[]) => number, n: number) {
  const all = closet(), l = outfits(all), seen = l.slice(0, n), rest = l.slice(n), mid = [...seen].map(taste).sort((a, b) => a - b)[n >> 1] ?? 0;
  const m = learn(seen.map((pieces, i): Choice => ({ pieces, good: rnd() < 0.1 ? taste(pieces) <= mid : taste(pieces) > mid, weight: 1, age: i })), all); let ok = 0, of = 0;
  for (let i = 0; i + 1 < rest.length; i += 2) { const d = taste(rest[i]) - taste(rest[i + 1]); if (!d) continue; of++; if (Math.sign(lean(m, rest[i]) - lean(m, rest[i + 1])) === Math.sign(d)) ok++; }
  return ok / of;
}
describe("taste", () => {
  it("knows nothing at first and changes nothing", () => { const all = closet(), m = learn([], all); expect(lean(m, all.slice(0, 3))).toBe(0); expect(learned(m)).toEqual({ likes: [], skips: [] }); const need = dayNeed("2026-06-01", undefined, "sightseeing", undefined); expect(offer(all, { ...need, taste: { ...m, skipped: [] } }, { limit: 10 })).toEqual(offer(all, need, { limit: 10 })); });
  it("picks the better of two unseen outfits after 40 choices, even when one in ten was a slip", () => { const r = Object.entries(PEOPLE).map(([k, t]) => [k, (right(t, 40) + right(t, 40) + right(t, 40)) / 3] as const); console.log("right after 40:", r.map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(", ")); for (const [, v] of r) expect(v).toBeGreaterThan(0.7); });
  it("gets better with more choices", () => { const avg = (n: number) => Object.values(PEOPLE).reduce((a, t) => a + right(t, n) + right(t, n) + right(t, n), 0) / 12, few = avg(8), many = avg(80); console.log(`after 8: ${Math.round(few * 100)}%, after 80: ${Math.round(many * 100)}%`); expect(many).toBeGreaterThan(few + 0.05); });
  it("does not take owning a lot of one colour for liking it", () => { const all = [...closet(), ...Array.from({ length: 20 }, () => item({ subcategory: "Shirt", colour: C.blue }))], l = outfits(all).slice(0, 60), m = learn(l.map(pieces => ({ pieces, good: true, weight: 1, age: 0 })), all); expect(Math.abs(m.w["c:blue"] ?? 0)).toBeLessThan(0.6); });
  it("moves liked outfits up without breaking the rules for the weather", () => {
    const all = closet(), l = outfits(all).slice(0, 60), m = { ...learn(l.map(pieces => ({ pieces, good: PEOPLE.earthy(pieces) >= 2, weight: 1, age: 0 })), all), skipped: [] }, need = dayNeed("2026-06-01", undefined, "sightseeing", undefined), earth = (n: typeof need) => offer(all, n, { limit: 10 }).outfits.slice(0, 5).reduce((a, o) => a + PEOPLE.earthy(o.ids.map(i => all.find(x => x.id === i)!)), 0);
    expect(earth({ ...need, taste: m })).toBeGreaterThan(earth(need)); const top = offer(all, { ...need, taste: m }, { limit: 1 }).outfits[0]; expect(Math.abs(top.parts.taste)).toBeLessThanOrEqual(10); expect(top.reasons[0]).toMatch(/^Colours/); expect(top.reasons.some(r => /You often choose/.test(r))).toBe(true); expect(learned(m).likes.length).toBeGreaterThan(0);
  });
  it("carries the taste over to clothes that are not owned", () => {
    const all = closet(), l = outfits(all).slice(0, 60), teach = (t: (o: Item[]) => number, at: number) => ({ ...learn(l.map(pieces => ({ pieces, good: t(pieces) >= at, weight: 1, age: 0 })), all), skipped: [] as string[] }), earthy = teach(PEOPLE.earthy, 2), dark = teach(PEOPLE.dark, 2), bit = (subcategory: string, colour: string): Bit => ({ category: "tops", subcategory, colour, pattern: "plain", fit: "regular" });
    const a = liking(earthy, "2026-06-01"), b = liking(dark, "2026-06-01"); expect(a(bit("Coat", C.brown), [])).toBeGreaterThan(a(bit("Coat", C.navy), [])); expect(b(bit("Coat", C.navy), [])).toBeGreaterThan(b(bit("Coat", C.brown), []));
    const on = l[0], shades = (k?: ReturnType<typeof liking>) => goesWith(on, all, 10, k).ideas.flatMap(x => x.shades.map(s => family(s.hex))), share = (x: string[]) => x.filter(c => ["brown", "beige", "olive"].includes(c)).length / x.length; expect(share(shades(a))).toBeGreaterThan(share(shades(b))); expect(worthAdding(all, 8, a).length).toBeGreaterThan(3);
  });
  it("never shows a refused piece again", () => { const all = closet(), on = outfits(all)[0], first = goesWith(on, all, 10).ideas[0], s = first.shades[0], k = liking({ n: 0, w: {}, skipped: [`${first.type}|${s.hex}`] }, "2026-06-01"); expect(goesWith(on, all, 10, k).ideas.filter(x => x.type === first.type).flatMap(x => x.shades.map(y => y.hex))).not.toContain(s.hex); });
});
describe("trends", () => {
  it("count only in their season and only for pieces that match", () => { expect(seasonOn("2026-12-27")?.name).toBe("winter 2026-27"); expect(seasonOn("2027-06-01")).toBeUndefined(); const l = (o: Partial<Item>) => trendsIn("2026-12-27", [item(o)]).map(t => t.id); expect(l({ subcategory: "Shirt", pattern: "check" })).toEqual(["checks"]); expect(l({ subcategory: "Leather jacket", colour: C.black })).toEqual(["leather"]); expect(l({ category: "bottoms", subcategory: "Chinos", colour: C.beige })).toEqual([]); expect(l({ subcategory: "Sweater", colour: C.navy })).toEqual([]); expect(l({ colour: C.beige })).toEqual(["camel"]); expect(l({ colour: "#e6dcc6" })).toEqual([]); expect(l({ colour: "#c8202f" })).toEqual(["red"]); expect(l({ colour: "#6d1f30" })).toEqual([]); expect(trendsIn("2027-06-01", [item({ pattern: "check" })])).toEqual([]); });
  it("name their sources", () => { for (const x of SEASONS) { expect(x.sources.length).toBeGreaterThan(1); expect(x.until > x.from).toBe(true); } });
});
