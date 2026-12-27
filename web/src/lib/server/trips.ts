import "server-only";
import { z } from "zod";
import type { Overrides } from "../style/rules";
import { lovedKeys } from "../style/score";
import { ITINERARY, PARTS, spots } from "../trips/itinerary";
import { makePlan, type Lock } from "../trips/plan";
import type { DayWeather, Part, Plan, TripInput } from "../trips/types";
import { tripDates } from "../trips/weather";
import { one, q, tx } from "./db";
import { HttpError, notFound } from "./http";
import { listItems, ownItems } from "./items";
import { listOutfits } from "./outfits";
import { pickedByHand, tasteOf } from "./taste";
import { solve } from "./solver";
import { browserForecasts, loadWeather, NOT_LOADED } from "./weather";

const date = z.iso.date(), place = z.object({ name: z.string().min(1).max(100), region: z.string().max(100), country: z.string().max(100), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), elevation: z.number().nullable(), timezone: z.string().max(60) }), clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable().optional();
const occasion = z.object({
  id: z.string().min(1).max(40), date, daypart: z.enum(PARTS as [Part, ...Part[]]), activity: z.enum(Object.keys(ITINERARY.activities) as [string, ...string[]]), dress: z.number().min(1).max(5).nullable(),
  title: z.string().trim().max(80).optional(), start: clock, end: clock, place: place.nullable().optional(), indoor: z.enum(["indoor", "outdoor", "mixed"]).nullable().optional(), walkKm: z.number().min(0).max(60).nullable().optional(), effort: z.int().min(0).max(3).nullable().optional(), transport: z.enum(Object.keys(ITINERARY.transport) as [string, ...string[]]).nullable().optional(), cover: z.boolean().nullable().optional(),
});
export const tripInput = z.object({
  name: z.string().trim().min(1, "is needed").max(80),
  stops: z.array(z.object({ place, from: date, to: date })).min(1, "need at least one destination").max(8),
  occasions: z.array(occasion).max(160),
  bag: z.object({ kind: z.enum(["backpack", "suitcase"]), litres: z.number().min(1).max(200), maxKg: z.number().min(0.1).max(60) }), laundryEvery: z.int().min(1).max(30).nullable(),
  styles: z.array(z.string().max(30)).max(12), colours: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(12), sensitivity: z.int().min(-2).max(2), mode: z.enum(["lightest", "balanced", "variety"]),
  mustCarry: z.array(z.uuid()).max(30), exclude: z.array(z.uuid()).max(200), extras: z.array(z.object({ name: z.string().trim().min(1).max(60), g: z.number().min(0).max(30000), l: z.number().min(0).max(100) })).max(30),
  accepted: z.array(z.string().max(40)).max(30), manual: z.record(z.iso.date(), z.object({ max: z.number().min(-60).max(60), min: z.number().min(-60).max(60), rain: z.boolean() })),
}).superRefine((t, c) => {
  t.stops.forEach((s, i) => { if (s.to < s.from) c.addIssue({ code: "custom", path: ["stops"], message: `${s.place.name} ends before it starts` }); if (i && s.from < t.stops[i - 1].to) c.addIssue({ code: "custom", path: ["stops"], message: `${s.place.name} starts before you leave ${t.stops[i - 1].place.name}` }); });
  if (tripDates(t).length > 35) c.addIssue({ code: "custom", path: ["stops"], message: "a trip can be up to 35 days long" });
  if (new Set(t.occasions.map(o => o.id)).size !== t.occasions.length) c.addIssue({ code: "custom", path: ["occasions"], message: "two activities share an id" });
});
export type TripRow = { id: string; name: string; input: TripInput; plan: Plan | null; created_at: string; updated_at: string };
type PackRow = { key: string; packed: boolean; position: number[] | null };
export async function getTrip(u: string, id: string) { const t = await one<TripRow>("select id,name,input,plan,created_at,updated_at from trips where user_id=$1 and id=$2", [u, id]); if (!t) throw notFound("That trip"); return t; }
const weatherRows = async (u: string, id: string) => (await q<{ data: DayWeather; fetched_at: Date }>("select data,fetched_at from trip_weather where user_id=$1 and trip_id=$2 order by date,place", [u, id]));
export async function fullTrip(u: string, id: string) {
  const [trip, w, packing] = await Promise.all([getTrip(u, id), weatherRows(u, id), q<PackRow>("select key,packed,position from trip_packing where user_id=$1 and trip_id=$2", [u, id])]);
  return { trip, weather: w.map(r => r.data), weatherAt: w[0]?.fetched_at ?? null, packing };
}
export async function checkTripItems(u: string, t: TripInput) { if (t.mustCarry.length) await ownItems(u, t.mustCarry); if (t.exclude.length) await ownItems(u, t.exclude); }

/** Pieces that were on the lists before and have been deleted since are dropped. Unknown pieces that are new to the lists are refused. */
export async function withoutDeleted(u: string, t: TripInput, before: TripInput): Promise<TripInput> {
  const own = new Set((await q<{ id: string }>("select id from items where user_id=$1 and id=any($2::uuid[])", [u, [...t.mustCarry, ...t.exclude]])).map(r => r.id)), was = new Set([...before.mustCarry, ...before.exclude]);
  const keep = (l: string[]) => l.filter(i => { if (own.has(i)) return true; if (was.has(i)) return false; throw notFound("One of those pieces"); });
  return { ...t, mustCarry: keep(t.mustCarry), exclude: keep(t.exclude) };
}

export const planAction = z.object({ refresh: z.boolean(), /** Plans the whole trip again instead of only what changed. */ fresh: z.boolean(), regenerate: z.string().max(40), swap: z.object({ occasion: z.string().max(40), ids: z.array(z.uuid()).min(1).max(12) }), lock: z.object({ occasion: z.string().max(40), locked: z.boolean() }), avoid: z.array(z.string().max(800)).max(30), /** The page can fetch a forecast itself when this server cannot. */ canFetch: z.boolean(), forecasts: browserForecasts }).partial();
export async function planTrip(u: string, id: string, a: z.infer<typeof planAction>, again = 0): Promise<void> {
  const { input, plan: previous } = await getTrip(u, id), known = new Set(input.occasions.map(o => o.id));
  for (const o of [a.regenerate, a.swap?.occasion, a.lock?.occasion]) if (o && !known.has(o)) throw notFound("That activity");
  if (a.swap) await ownItems(u, a.swap.ids);
  if (a.lock) { await q("update trip_outfits set locked=$4 where user_id=$1 and trip_id=$2 and occasion=$3", [u, id, a.lock.occasion, a.lock.locked]); const t = await getTrip(u, id); if (t.plan) { t.plan.chosen = t.plan.chosen.map(c => (c.occasion === a.lock!.occasion ? { ...c, locked: a.lock!.locked } : c)); await q("update trips set plan=$3 where user_id=$1 and id=$2", [u, id, JSON.stringify(t.plan)]); } return; }

  const rows = await weatherRows(u, id), want = spots(input), had = new Set(rows.map(r => `${r.data.date}|${r.data.place ?? "?"}`)), stale = !rows.length || Date.now() - +new Date(rows[0].fetched_at) > (rows.some(r => r.data.note.includes(NOT_LOADED)) ? 6e5 : 3 * 36e5);
  const { weather, ask } = a.forecasts || a.refresh || stale || [...want.keys()].some(k => !had.has(k)) ? await loadWeather(input, a.forecasts) : { weather: rows.map(r => r.data).filter(w => want.has(`${w.date}|${w.place}`)), ask: [] };
  // Asked before the slow planning, so the page fetches the forecast and the plan is made once.
  if (ask.length && a.canFetch && !a.forecasts) throw new HttpError(424, "The forecast could not be loaded here.", { ask });
  const saved = await q<{ occasion: string; item_ids: string[]; locked: boolean }>("select occasion,item_ids,locked from trip_outfits where user_id=$1 and trip_id=$2", [u, id]);
  const locked = new Map(saved.filter(s => s.locked && known.has(s.occasion)).map(s => [s.occasion, s.item_ids]));
  if (a.swap) locked.set(a.swap.occasion, a.swap.ids);
  const items = await listItems(u), have = new Set(items.map(i => i.id));
  // An outfit whose pieces were deleted can no longer be held.
  for (const [k, ids] of locked) if (!ids.every(i => have.has(i))) locked.delete(k);
  const locks: Lock[] = [], avoid: Record<string, string[]> = {};
  if (a.regenerate) {
    locked.delete(a.regenerate);
    const cur = saved.find(s => s.occasion === a.regenerate); avoid[a.regenerate] = [...(cur ? [[...cur.item_ids].sort().join("|")] : []), ...(a.avoid ?? [])];
  }
  for (const [occasion, ids] of locked) locks.push({ occasion, ids });
  const prefs = await one<{ rules: Overrides }>("select rules from profiles where user_id=$1", [u]);
  const plan = await makePlan({ trip: input, items, weather, overrides: prefs?.rules, locks, avoid, loved: lovedKeys(await listOutfits(u), items), taste: (await tasteOf(u, items)).taste, previous: a.fresh ? null : previous }, solve);
  for (const c of plan.chosen) c.locked = locked.has(c.occasion);
  const fresh = await tx(async t => {
    // Planning takes seconds. If the trip was edited meanwhile, this plan belongs to the old version and must not be stored.
    const [now] = await t.q<{ input: TripInput }>("select input from trips where user_id=$1 and id=$2 for update", [u, id]);
    if (!now) throw notFound("That trip");
    if (JSON.stringify(now.input) !== JSON.stringify(input)) return false;
    await t.q("delete from trip_weather where user_id=$1 and trip_id=$2", [u, id]);
    for (const w of weather) await t.q("insert into trip_weather(user_id,trip_id,date,place,source,data) values ($1,$2,$3,$4,$5,$6)", [u, id, w.date, w.place ?? "", w.source, JSON.stringify(w)]);
    if (a.swap) { const old = saved.find(s => s.occasion === a.swap!.occasion)?.item_ids ?? [], key = (l: string[]) => [...l].sort().join(); if (key(old) !== key(a.swap.ids)) await pickedByHand(t, u, `${id}:${a.swap.occasion}`, a.swap.ids); }
    if (plan.chosen.length) {
      await t.q("delete from trip_outfits where user_id=$1 and trip_id=$2", [u, id]);
      for (const c of plan.chosen) await t.q("insert into trip_outfits(user_id,trip_id,occasion,item_ids,locked) values ($1,$2,$3,$4,$5)", [u, id, c.occasion, c.outfit.ids, c.locked]);
      // Ticks for things that are no longer on the list are cleared.
      await t.q("delete from trip_packing where user_id=$1 and trip_id=$2 and key<>all($3)", [u, id, [...plan.items.filter(i => i.packedQty > 0).map(i => i.id), ...plan.basics.map(b => b.key), ...input.extras.map(e => "extra:" + e.name)]]);
    }
    await t.q("update trips set plan=$3,updated_at=now() where user_id=$1 and id=$2", [u, id, JSON.stringify(plan)]);
    return true;
  });
  if (fresh) return;
  if (again > 2) throw new HttpError(409, "The trip kept changing while it was planned. Try again.");
  return planTrip(u, id, a, again + 1);
}
export async function setPacked(u: string, id: string, key: string, packed: boolean, position: number[] | null) {
  const { plan, input } = await getTrip(u, id);
  if (!plan || ![...plan.items.map(i => i.id), ...plan.basics.map(b => b.key), ...input.extras.map(e => "extra:" + e.name)].includes(key)) throw new HttpError(400, "That is not on the packing list. Add it to the trip first.");
  await q("insert into trip_packing(user_id,trip_id,key,packed,position) values ($1,$2,$3,$4,$5) on conflict (trip_id,key) do update set packed=excluded.packed,position=coalesce(excluded.position,trip_packing.position)", [u, id, key, packed, position ? JSON.stringify(position) : null]);
}
