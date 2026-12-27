import { expect, it } from "vitest";
import { makePlan } from "@/lib/trips/plan";
import { dates } from "@/lib/trips/weather";
import { day, item, solve, trip, wardrobe } from "./kit";
const D = (n: number) => dates("2027-01-10", "2027-03-30").slice(0, n), w = wardrobe();
const mild = (ds: string[]) => ds.map(d => day(d, 17, 10));
it("solves two weeks with two occasions a day in good time", async () => { const d = D(14), t0 = Date.now(), p = await makePlan({ trip: trip(d, [["sightseeing", "dinner"], ["business", "dinner"]], { laundryEvery: 3, bag: { kind: "suitcase", litres: 90, maxKg: 23 }, accepted: [] }), items: [...w, item({ id: "t3", name: "Tee 3", quantity: 4 }), item({ id: "s2", name: "Shirt 2", subcategory: "Shirt", quantity: 3, formality: 4 })], weather: mild(d) }, solve); expect(p.chosen).toHaveLength(28); expect(Date.now() - t0).toBeLessThan(35000); });
it("lets other visitors in while it plans", async () => {
  const d = D(8); let turns = 0, going = true; const tick = () => { turns++; if (going) setImmediate(tick); }, wait = { n: 0 };
  setImmediate(tick); const p = await makePlan({ trip: trip(d, [["sightseeing", "dinner"]], { laundryEvery: 3, bag: { kind: "suitcase", litres: 90, maxKg: 23 } }), items: w, weather: mild(d) }, async lp => { wait.n = turns; return solve(lp); }); going = false;
  expect(p.chosen).toHaveLength(16); expect(wait.n).toBeGreaterThanOrEqual(16); // once for each activity, even before the solver starts
});
