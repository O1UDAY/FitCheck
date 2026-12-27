import type { Item } from "./items";
import type { PlanRow } from "./server/plans";
import { generate, type Candidate, type Gap, type Need } from "./style/score";
import type { Taste } from "./style/taste";
import { needFor } from "./trips/plan";
import type { DayWeather, TripInput } from "./trips/types";
import { shift } from "./trips/weather";
import type { Profile } from "../components/account";
export type Wish = { activity: string; favourites: boolean; rediscover: boolean };
export const monday = (d: string) => shift(d, -((new Date(d + "T00:00Z").getUTCDay() + 6) % 7));
/** The days shown together: one week, or every week that touches a month. */
export function span(d: string, view: "Week" | "Month") { if (view === "Week") return { from: monday(d), to: shift(monday(d), 6) }; const first = d.slice(0, 8) + "01", last = shift(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7), 1)).toISOString().slice(0, 10), -1); return { from: monday(first), to: shift(monday(last), 6) }; }
/** Another month without skipping one: the 31st leads to the first of the next month. */
export const flip = (d: string, view: "Week" | "Month", by: number) => (view === "Week" ? shift(d, by * 7) : new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1 + by, 1)).toISOString().slice(0, 10));
/** What a day asks for. Without a forecast, only the occasion counts. */
export function dayNeed(date: string, w: DayWeather | undefined, activity: string, me: Profile | undefined, loved: string[] = [], taste?: Taste): Need {
  const trip = { name: "", stops: [], occasions: [], bag: { kind: "suitcase", litres: 1, maxKg: 1 }, laundryEvery: null, styles: me?.styles ?? [], colours: me?.colours ?? [], sensitivity: me?.temp_sensitivity ?? 0, mode: "balanced", mustCarry: [], exclude: [], extras: [], accepted: [], manual: {} } as TripInput;
  return needFor({ trip, items: [], weather: w ? [{ ...w, place: undefined }] : [], overrides: me?.rules, loved, taste }, { id: date, date, daypart: "day", activity, dress: null });
}
/** Outfits for a need. When a rule cannot be met with these clothes, such as rain without a raincoat, outfits still come and the gap is named beside them. */
export function offer(items: Item[], need: Need, o: { limit: number; pin?: string[] }): { outfits: Candidate[]; gaps: Gap[] } {
  const gaps: Gap[] = []; let r = generate(items, need, o);
  while (!r.outfits.length && gaps.length < 8) { const more = r.gaps.filter(g => !gaps.some(x => x.rule === g.rule)); if (!more.length) break; gaps.push(...more); r = generate(items, { ...need, accepted: [...(need.accepted ?? []), ...gaps.map(g => g.rule)] }, o); }
  return { outfits: r.outfits, gaps };
}
/** Outfits for one day, best first. Clothes planned for the days around it, and outfits already turned down, move out of the way. */
export function suggest(items: Item[], need: Need, wish: Wish, near: Set<string>, no: Set<string>): { list: Candidate[]; gaps: Gap[] } {
  const pool = wish.favourites ? items.filter(i => i.favourite) : items, by = new Map(items.map(i => [i.id, i])), all = offer(pool, need, { limit: 40 }), list = all.outfits.filter(o => !no.has(o.key));
  const seen = (id: string) => by.get(id)?.wear_count ?? 0, most = Math.max(1, ...items.map(i => i.wear_count));
  const rank = (o: Candidate) => { const big = o.ids.filter(id => ["tops", "bottoms", "footwear"].includes(by.get(id)?.category ?? "")), n = Math.max(1, big.length); return o.score - (big.filter(id => near.has(id) && by.get(id)?.category !== "footwear").length / n) * 14 - (wish.rediscover ? (big.reduce((s, id) => s + seen(id) / most, 0) / n) * 45 : 0); };
  return { list: list.map(o => ({ o, r: rank(o) })).sort((a, b) => b.r - a.r).map(x => x.o), gaps: all.gaps };
}
/** Days in a row with an outfit, counted back from today. A day that is not planned yet does not break it until it is over. */
export function streak(plans: Pick<PlanRow, "date">[], now: string) { const on = new Set(plans.map(p => p.date)); let d = on.has(now) ? now : shift(now, -1), n = 0; while (on.has(d)) { n++; d = shift(d, -1); } return n; }
