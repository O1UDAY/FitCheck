import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dominant, family, pairScore } from "@/lib/style/colour";
import { applies, RULES, withOverrides } from "@/lib/style/rules";
import { generate } from "@/lib/style/score";
import { topOf, traits, type Item } from "@/lib/items";
import { makePlan, needFor } from "@/lib/trips/plan";
import { conditions, dates, fromClimate, fromForecast, unavailable } from "@/lib/trips/weather";
import { day, item, solve, trip, wardrobe } from "./kit";
const D = (n: number) => dates("2027-01-10", "2027-03-30").slice(0, n);
const mild = (ds: string[]) => ds.map(d => day(d, 17, 10));

describe("colour", () => {
  it("names families", () => { expect(["#2a3043", "#ddd2bd", "#1f1e21", "#ece9e2", "#8f9093", "#5a3a26", "#6b6a4c", "#7c2f2c"].map(family)).toEqual(["navy", "beige", "black", "white", "grey", "brown", "olive", "red"]); });
  it("rates classic pairs above clashes", () => { expect(pairScore("#2a3043", "#ece9e2").score).toBeGreaterThan(pairScore("#d02020", "#e06090").score + 0.2); });
  it("is symmetric", () => { const w = wardrobe(); for (const a of w) for (const b of w) expect(pairScore(a.colour, b.colour).score).toBe(pairScore(b.colour, a.colour).score); });
  it("finds the main colour and ignores transparent pixels", () => { const px = new Uint8ClampedArray(4 * 1000); for (let i = 0; i < 1000; i++) px.set(i < 500 ? [255, 0, 0, 0] : i < 900 ? [42, 48, 67, 255] : [230, 220, 200, 255], i * 4); const c = dominant(px); expect(family(c[0].hex)).toBe("navy"); expect(c.some(x => family(x.hex) === "red")).toBe(false); });
});
describe("rules", () => {
  const rain = RULES.rules.find(r => r.id === "rain")!;
  it("never fires on unknown weather", () => { expect(applies(rain, { rain_mm: null })).toBe(false); expect(applies(rain, { rain_mm: 3 })).toBe(true); });
  it("honours user thresholds and switches", () => { expect(applies(withOverrides({ rain: { value: 10 } }).find(r => r.id === "rain")!, { rain_mm: 5 })).toBe(false); expect(withOverrides({ rain: { off: true } }).some(r => r.id === "rain")).toBe(false); });
});
describe("weather", () => {
  const block = (time: string[], v: number | null) => ({ elevation: 900, daily: { time, temperature_2m_max: time.map(() => v), temperature_2m_min: time.map(() => v), apparent_temperature_max: time.map(() => v), apparent_temperature_min: time.map(() => v), precipitation_sum: time.map((_, i) => (i % 2 ? 6 : 0)), snowfall_sum: time.map(() => 0), wind_speed_10m_max: time.map(() => 9), relative_humidity_2m_mean: time.map(() => 60) } });
  it("drops forecast days without temperatures", () => { expect(fromForecast(block(["2027-01-01"], null)).size).toBe(0); expect(fromForecast(block(["2027-01-01"], 4)).get("2027-01-01")!.source).toBe("forecast"); });
  it("averages past years, labels them and leaves UV unknown", () => { const c = fromClimate("2027-01-02", [block(dates("2024-12-28", "2025-01-08"), 4), block(dates("2025-12-28", "2026-01-08"), 8)])!; expect(c.source).toBe("climate"); expect(c.max).toBe(6); expect(c.uv).toBeNull(); expect(c.note).toContain("2 past years"); });
  it("refuses an average from too little data", () => { expect(fromClimate("2027-06-02", [block(dates("2025-01-01", "2025-01-05"), 4)])).toBeNull(); });
  it("handles 29 February", () => { expect(fromClimate("2028-02-29", [block(dates("2025-02-24", "2025-03-04"), 4), block(dates("2026-02-24", "2026-03-04"), 4)])!.max).toBe(4); });
  it("gives no feels-like value when unavailable", () => { expect(conditions(unavailable("2027-01-01", "x"), "day").feels).toBeNull(); });
});
describe("outfits", () => {
  const w = wardrobe();
  const need = (act: string, hi: number, lo: number, o = {}) => { const d = D(1), t = trip(d, [act]); return needFor({ trip: t, items: w, weather: [day(d[0], hi, lo, o)] }, t.occasions[0]); };
  it("always has a top, a bottom and shoes", () => { for (const c of generate(w, need("sightseeing", 17, 10)).outfits) { const s = c.ids.map(id => traits(w.find(i => i.id === id)!).slot); expect(s.filter(x => x === "bottom")).toHaveLength(1); expect(s.filter(x => x === "shoes")).toHaveLength(1); expect(topOf(c.ids.map(id => w.find(i => i.id === id)!))).toBeDefined(); } });
  it("plans a trip from three jumpers, one pair of jeans and one pair of shoes", async () => { const own = [["a", "Sweater"], ["b", "Sweater"], ["c", "Sweatshirt"]].map(([id, subcategory]) => item({ id, name: id, category: "tops", subcategory })).concat(item({ id: "j", name: "Jeans", category: "bottoms", subcategory: "Baggy jeans" }), item({ id: "s", name: "Shoes", category: "footwear", subcategory: "Sneakers" })), d = D(5), p = await makePlan({ trip: trip(d, ["sightseeing"]), items: own, weather: d.map(x => day(x, 20, 10)) }, solve); expect(p.chosen.length).toBeGreaterThan(0); expect(p.gaps.map(g => g.rule)).not.toContain("have-top"); for (const c of p.chosen) expect(topOf(c.outfit.ids.map(id => own.find(i => i.id === id)!))).toBeDefined(); expect(p.chosen).toHaveLength(5); for (const k of ["a", "b", "c"]) expect(p.chosen.filter(c => c.outfit.ids.includes(k)).length, k).toBeLessThanOrEqual(2); });
  it("dresses formally for a formal event", () => { for (const c of generate(w, need("formal event", 17, 10)).outfits) { expect(c.ids).toContain("trousers"); expect(c.ids).toContain("loafers"); expect(c.ids).toContain("shirt"); } });
  it("wears boots for hiking", () => { const r = generate(w, need("hiking", 12, 4)); expect(r.outfits.length).toBeGreaterThan(0); for (const c of r.outfits) expect(c.ids).toContain("boots"); });
  it("reaches the needed warmth in the cold", () => { const r = generate(w, need("sightseeing", 2, -6)); expect(r.outfits.length).toBeGreaterThan(0); expect(Math.min(...r.outfits.map(c => c.warmth))).toBeGreaterThanOrEqual(8.5); });
  it("reports missing rain protection instead of ignoring it", () => { const r = generate(w, need("sightseeing", 15, 9, { rain: 12 })); expect(r.outfits).toHaveLength(0); expect(r.gaps[0].rule).toBe("rain"); });
  it("uses an umbrella when there is one", () => { const u = item({ id: "umb", name: "Umbrella", category: "accessories", subcategory: "Umbrella" }); const r = generate([...w, u], need("sightseeing", 15, 9, { rain: 12 })); expect(r.outfits.length).toBeGreaterThan(0); expect(r.outfits.every(c => c.ids.includes("umb"))).toBe(true); });
  it("leaves dirty clothes out", () => { const r = generate(w.map(i => (i.id === "tee" ? { ...i, laundry: "dirty" as const } : i)), need("sightseeing", 20, 14)); expect(r.outfits.some(c => c.ids.includes("tee"))).toBe(false); });
  it("works with only a type filled in", () => { const bare = [item({ subcategory: "Shirt" }), item({ category: "bottoms", subcategory: "Chinos" }), item({ category: "footwear", subcategory: "Sneakers" })]; expect(generate(bare, need("sightseeing", 22, 16)).outfits).toHaveLength(1); expect(traits(bare[0]).estimated).toContain("weight"); });
  it("gives the same answer every time", () => { const n = need("dinner", 14, 8); expect(generate(w, n)).toEqual(generate(w, n)); });
});
describe("packing", () => {
  const w = wardrobe();
  it("covers every occasion, counts pieces once and obeys the limits", async () => {
    const d = D(4), t = trip(d, [["sightseeing", "dinner"]], { laundryEvery: 2 }), p = await makePlan({ trip: t, items: w, weather: mild(d) }, solve);
    expect(p.conflicts).toEqual([]); expect(p.chosen).toHaveLength(8); expect(new Set(p.items.map(i => i.id)).size).toBe(p.items.length);
    expect(p.totals.packedG).toBeLessThanOrEqual(15000); expect(p.totals.packedL).toBeLessThanOrEqual(60);
    for (const c of p.chosen) for (const id of c.outfit.ids) expect(p.items.some(i => i.id === id)).toBe(true);
    for (const i of p.items) { const lim = traits(w.find(x => x.id === i.id)!).rewear; for (let k = 0; k < d.length; k += 2) expect(i.days.filter(x => d.slice(k, k + 2).includes(x)).length).toBeLessThanOrEqual(lim * i.qty); }
  });
  it("does not count travel clothes in the bag", async () => { const d = D(1), p = await makePlan({ trip: trip(d, ["travel"]), items: w, weather: mild(d) }, solve); expect(p.items.every(i => i.worn && i.packedQty === 0)).toBe(true); expect(p.totals.wornG).toBeGreaterThan(0); expect(p.totals.packedG).toBe(60 + 50 + 350); });
  it("packs lighter in the lightest mode and more in the variety mode", async () => { const d = D(4), run = (mode: "lightest" | "variety") => makePlan({ trip: trip(d, ["sightseeing"], { mode, laundryEvery: 2 }), items: w, weather: mild(d) }, solve); const [a, b] = await Promise.all([run("lightest"), run("variety")]); expect(a.totals.packedG).toBeLessThanOrEqual(b.totals.packedG); expect(new Set(b.chosen.map(c => c.outfit.key)).size).toBeGreaterThanOrEqual(new Set(a.chosen.map(c => c.outfit.key)).size); expect(new Set(b.chosen.map(c => c.outfit.key)).size).toBe(4); });
  it("explains a bag that is too small and the fix works", async () => {
    const d = D(3), t = trip(d, ["sightseeing"], { bag: { kind: "backpack", litres: 2, maxKg: 0.5 } }), p = await makePlan({ trip: t, items: w, weather: mild(d) }, solve);
    expect(p.status).toBe("conflict"); expect(p.conflicts[0].title).toContain("fit"); const bag = { ...t.bag }; for (const f of p.conflicts[0].fix) { if (f.patch === "weight") bag.maxKg = f.value as number; if (f.patch === "capacity") bag.litres = f.value as number; }
    expect((await makePlan({ trip: { ...t, bag }, items: w, weather: mild(d) }, solve)).conflicts).toEqual([]);
  });
  it("explains too few clean clothes and laundry solves it", async () => {
    const few = w.filter(i => ["tee", "jeans", "sneakers"].includes(i.id)), d = D(4), t = trip(d, ["sightseeing"]), wx = d.map(x => day(x, 22, 17));
    const p = await makePlan({ trip: t, items: few, weather: wx }, solve); expect(p.conflicts[0].title).toContain("clean clothes"); expect(p.conflicts[0].detail).toContain("White heavy tee");
    expect((await makePlan({ trip: { ...t, laundryEvery: 1 }, items: few, weather: wx }, solve)).conflicts).toEqual([]);
    expect((await makePlan({ trip: t, items: few.map(i => (i.id === "tee" ? { ...i, quantity: 4 } : i)), weather: wx }, solve)).items.find(i => i.id === "tee")!.qty).toBe(4);
  });
  it("names a gap, and accepting it plans with a warning", async () => { const d = D(1), wx = [day(d[0], 12, 7, { rain: 20 })], t = trip(d, ["sightseeing"]); const p = await makePlan({ trip: t, items: w, weather: wx }, solve); expect(p.gaps[0].rule).toBe("rain"); const q = await makePlan({ trip: { ...t, accepted: ["rain"] }, items: w, weather: wx }, solve); expect(q.conflicts).toEqual([]); expect(q.chosen[0].outfit.warnings.join()).toContain("Rain protection"); });
  it("handles an empty wardrobe", async () => { const d = D(2), p = await makePlan({ trip: trip(d, ["sightseeing"]), items: [], weather: mild(d) }, solve); expect(p.gaps.map(g => g.rule)).toEqual(["have-top", "have-bottom", "have-shoes"]); });
  it("keeps locks, must-carry pieces and exclusions", async () => { const d = D(2), ids = ["teeblack", "jeans", "sneakers"], t = trip(d, ["sightseeing"], { mustCarry: ["bag"], exclude: ["leather"] }), p = await makePlan({ trip: t, items: w, weather: mild(d), locks: [{ occasion: t.occasions[1].id, ids }] }, solve); expect(p.chosen[1].outfit.ids).toEqual(ids); expect(p.chosen[1].locked).toBe(true); expect(p.items.some(i => i.id === "bag")).toBe(true); expect(p.items.some(i => i.id === "leather")).toBe(false); });
  it("finds a different outfit when one day is regenerated", async () => { const d = D(1), t = trip(d, ["sightseeing"]), a = await makePlan({ trip: t, items: w, weather: mild(d) }, solve), b = await makePlan({ trip: t, items: w, weather: mild(d), avoid: { [t.occasions[0].id]: [a.chosen[0].outfit.key] } }, solve); expect(b.chosen[0].outfit.key).not.toBe(a.chosen[0].outfit.key); });
  it("plans without weather and says so", async () => { const d = D(2), p = await makePlan({ trip: trip(d, ["sightseeing"]), items: w, weather: d.map(x => unavailable(x, "offline")) }, solve); expect(p.chosen).toHaveLength(2); expect(p.notes.join()).toContain("unavailable"); expect(p.chosen[0].alternative).toBeNull(); });
});
it("keeps machine learning out of the trip planner", () => { for (const dir of ["src/lib/trips", "src/lib/style"]) for (const f of readdirSync(dir)) expect(readFileSync(`${dir}/${f}`, "utf8")).not.toMatch(/mediapipe|onnx|openai|anthropic|tensorflow|fashn/i); });

describe("heat", () => {
  it("does not offer a jumper on a hot day when lighter outfits exist, and says so truthfully when nothing else is owned", () => {
    const mk = (id: string, category: string, subcategory: string) => ({ ...item({}), id, name: id, category, subcategory }) as Item, base = [mk("tee", "tops", "T-shirt"), mk("knit", "tops", "Sweater"), mk("jeans", "bottoms", "Jeans"), mk("shoe", "footwear", "Sneakers")], need = { feels: 31, facts: {}, activity: "travel" };
    for (const o of generate(base, need).outfits) expect(o.ids).not.toContain("knit");
    const hot = generate([...base.slice(0, 1).map(i => ({ ...i, warmth: 6 })), ...base.slice(2)], need).outfits[0];
    expect(hot.reasons.join()).toContain("is high for"); expect(hot.warnings.join()).toContain("too warm");
  });
});
