import { expect, it } from "vitest";
import { makePlan } from "@/lib/trips/plan";
import type { Occasion, Part } from "@/lib/trips/types";
import { dates } from "@/lib/trips/weather";
import { day, item, solve, trip, wardrobe } from "./kit";
const w = [...wardrobe(), item({ id: "t3", name: "Tee 3", quantity: 4 }), item({ id: "s2", name: "Shirt 2", subcategory: "Shirt", quantity: 3, formality: 4 })];
const plan = async (n: number, parts: [Part, string][]) => { const d = dates("2027-01-10", "2027-03-30").slice(0, n), t = trip(d, ["sightseeing"], { laundryEvery: 3, bag: { kind: "suitcase", litres: 90, maxKg: 23 } }), t0 = Date.now(); t.occasions = d.flatMap(x => parts.map(([daypart, activity]): Occasion => ({ id: `${x}-${daypart}`, date: x, daypart, activity, dress: null }))); const p = await makePlan({ trip: t, items: w, weather: d.map((x, i) => day(x, 14 + (i % 5) * 2, 7 + (i % 5))) }, solve); console.log(`${n} days, ${t.occasions.length} activities: ${Date.now() - t0} ms, ${p.status}, ${p.items.length} pieces`); return { p, ms: Date.now() - t0 }; };
it("plans a week with four activities a day", async () => { const { p, ms } = await plan(7, [["morning", "sightseeing"], ["afternoon", "museum"], ["evening", "dinner"], ["night", "nightlife"]]); expect(p.chosen).toHaveLength(28); expect(ms).toBeLessThan(30000); });
it("plans two weeks with three activities a day", async () => { const { p, ms } = await plan(14, [["morning", "sightseeing"], ["afternoon", "shopping"], ["evening", "dinner"]]); expect(p.chosen).toHaveLength(42); expect(ms).toBeLessThan(30000); });
