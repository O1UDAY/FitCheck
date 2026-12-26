import { expect, it } from "vitest";
import { slotOf } from "@/lib/items";
import { dayNeed, flip, span, streak, suggest } from "@/lib/planner";
import { money, readShop } from "@/lib/shop";
import { period, resting } from "@/lib/stats";
import { day, item, wardrobe } from "./kit";
const wish = { activity: "sightseeing", favourites: false, rediscover: false };
it("shows whole weeks and never skips a month", () => {
  expect(span("2026-12-26", "Week")).toEqual({ from: "2026-12-21", to: "2026-12-27" }); expect(span("2027-02-10", "Month")).toEqual({ from: "2027-02-01", to: "2027-02-28" }); expect(span("2026-08-15", "Month")).toEqual({ from: "2026-07-27", to: "2026-09-06" });
  expect(flip("2027-01-31", "Month", 1)).toBe("2027-02-01"); expect(flip("2027-01-10", "Month", -1)).toBe("2026-12-01"); expect(flip("2026-12-28", "Week", 1)).toBe("2027-01-04");
});
it("counts days in a row and does not end the row before today is over", () => { const p = (...d: string[]) => d.map(date => ({ date })); expect(streak(p("2026-12-24", "2026-12-25"), "2026-12-26")).toBe(2); expect(streak(p("2026-12-24", "2026-12-25", "2026-12-26"), "2026-12-26")).toBe(3); expect(streak(p("2026-12-24"), "2026-12-26")).toBe(0); });
it("suggests warm clothes on a cold day and light ones on a hot day", () => {
  const all = wardrobe(), by = new Map(all.map(i => [i.id, i])), top = (max: number, min: number) => suggest(all, dayNeed("2026-12-26", day("2026-12-26", max, min), "sightseeing", undefined), wish, new Set(), new Set()).list[0].ids.map(i => slotOf(by.get(i)!));
  expect(top(4, -3)).toContain("outer"); expect(top(36, 28)).not.toContain("outer");
});
it("still suggests something for heavy rain without rain gear, and names what is missing", () => { const all = wardrobe().filter(i => !i.waterproof), r = suggest(all, dayNeed("2026-12-26", day("2026-12-26", 22, 16, { rain: 25, rainChance: 95 }), "sightseeing", undefined), wish, new Set(), new Set()); expect(r.list.length).toBeGreaterThan(3); expect(r.gaps.length).toBeGreaterThan(0); expect(suggest([], dayNeed("2026-12-26", undefined, "sightseeing", undefined), wish, new Set(), new Set()).list).toEqual([]); });
it("moves planned, refused and often worn clothes out of the way", () => {
  const all = wardrobe(), need = dayNeed("2026-12-26", undefined, "sightseeing", undefined), first = suggest(all, need, wish, new Set(), new Set()).list[0]; expect(suggest(all, need, wish, new Set(), new Set([first.key])).list[0].key).not.toBe(first.key); const big = first.ids.filter(i => ["tops", "bottoms"].includes(all.find(x => x.id === i)!.category)); expect(suggest(all, need, wish, new Set(big), new Set()).list[0].ids).not.toEqual(first.ids);
  const worn = all.map(i => ({ ...i, wear_count: big.includes(i.id) ? 40 : 0 })), rare = suggest(worn, need, { ...wish, rediscover: true }, new Set(), new Set()).list[0]; expect(rare.ids.some(i => big.includes(i))).toBe(false); expect(suggest(all, need, { ...wish, favourites: true }, new Set(), new Set()).list).toEqual([]);
});
it("counts wears inside the period only", () => {
  const a = item({ id: "a", wear_count: 9 }), b = item({ id: "b" }), g = item({ id: "g", laundry: "gone", wear_count: 3 }), log = { wears: [{ id: "a", date: "2026-12-20" }, { id: "a", date: "2026-11-01" }, { id: "g", date: "2026-12-20" }], outfits: [{ ids: ["a"], date: "2026-12-20" }], since: "2026-11-01" };
  expect(period([a, b, g], log, "7 days", "2026-12-26")).toMatchObject({ own: 2, share: 0.5, wears: 1, outfits: 1 }); expect(period([a, b, g], log, "All time", "2026-12-26").wears).toBe(9);
  const old = item({ id: "o", created_at: "2026-01-01" }), rest = item({ id: "s", created_at: "2026-01-01", laundry: "stored" }), fresh = item({ id: "f", created_at: "2026-12-20" }); expect(resting([old, rest, fresh], "2026-12-26").map(i => i.id)).toEqual(["o"]);
});
it("reads prices and product pages the way shops write them", () => {
  for (const [s, n] of [["₹1,299.00", 1299], ["1.299,00 €", 1299], ["1,299", 1299], ["1.299", 1299], ["12.5", 12.5], [1499, 1499], ["", null], ["free", null]] as const) expect(money(s), String(s)).toBe(n);
  const page = `<title>x</title><script type="application/ld+json">{"@type":"Product","name":"Tee &amp; co","brand":"Acme","image":{"url":"/a.jpg"},"offers":{"lowPrice":"499","priceCurrency":"INR"}}</script>`; expect(readShop(page, "https://shop.test/p/1")).toEqual({ name: "Tee & co", brand: "Acme", price: 499, currency: "INR", image: "https://shop.test/a.jpg" });
  expect(readShop("<title>News</title>", "https://a.test")).toBeNull(); expect(readShop('<meta property="og:title" content="T"><meta property="og:image" content="javascript:alert(1)">', "https://a.test")).toBeNull();
});
it("offers another top tomorrow when only the tops differ", () => {
  const few = wardrobe().filter((i, n, l) => i.category === "tops" ? ["Sweater", "Hoodie", "T-shirt"].includes(i.subcategory) : l.findIndex(x => x.category === i.category) === n), need = (d: string) => dayNeed(d, undefined, "sightseeing", undefined), one = suggest(few, need("2026-12-26"), wish, new Set(), new Set()).list[0], two = suggest(few, need("2026-12-27"), wish, new Set(one.ids), new Set()).list[0], tops = (ids: string[]) => ids.filter(i => few.find(x => x.id === i)!.category === "tops");
  expect(tops(two.ids).some(i => one.ids.includes(i))).toBe(false);
});
