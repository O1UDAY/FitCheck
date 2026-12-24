import data from "../../../rules/activities.json";
import type { DayWeather, Occasion, Part, Place, Setting, TripInput } from "./types";
import { dates, stopFor } from "./weather";

type Activity = { label: string; tag: string; walk: number; effort: number; indoor: Setting; band?: [number, number]; terrain?: string; cover?: boolean; note?: string };
export const ITINERARY = data as unknown as { parts: Record<Part, { label: string; from: number; to: number; share: number }>; effortDegrees: number; indoorWarmUp: number; indoorTemperature: number; transport: Record<string, string>; activities: Record<string, Activity> };
export const PARTS = Object.keys(ITINERARY.parts) as Part[];
export const activityOf = (id: string): Activity => ITINERARY.activities[id] ?? { label: id, tag: id, walk: 2, effort: 1, indoor: "mixed" };
/** What the activity is like. Anything the user filled in wins over the typical values. */
export function profileOf(o: Occasion) {
  const a = activityOf(o.activity);
  return { ...a, indoor: o.indoor ?? a.indoor, walk: o.walkKm ?? a.walk, effort: o.effort ?? a.effort, cover: o.cover ?? !!a.cover };
}
/** The usual effort, walking and ground of an activity, for advice outside a trip. */
export function usual(tag: string) { const a = activityOf(tag); return { facts: { terrain: a.terrain ?? null, effort: a.effort, walk_km: a.walk }, adjust: a.effort >= 2 ? a.effort * ITINERARY.effortDegrees : 0 }; }
const hour = (t: string) => +t.slice(0, 2) + +t.slice(3, 5) / 60;
/** Hours counted from midnight of the activity's date. An end after midnight is above 24. */
export function windowOf(o: Pick<Occasion, "daypart" | "start" | "end">) {
  const p = ITINERARY.parts[o.daypart]; if (!o.start) return { from: p.from, to: p.to };
  const from = hour(o.start); let to = o.end ? hour(o.end) : from + 2; if (to <= from) to += 24;
  return { from, to };
}
export const partAt = (t: string): Part => { const h = hour(t); return h < 5 ? "night" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 21 ? "evening" : "night"; };
export const inOrder = (list: Occasion[]) => [...list].sort((a, b) => a.date.localeCompare(b.date) || windowOf(a).from - windowOf(b).from || windowOf(a).to - windowOf(b).to || a.id.localeCompare(b.id));
export const placeKey = (p: Pick<Place, "lat" | "lon">) => `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
/** The town you leave on a day that starts in one town and ends in another. */
const leaving = (t: TripInput, date: string) => { const i = t.stops.indexOf(stopFor(t, date)!); return i > 0 && t.stops[i].from === date ? t.stops[i - 1].place : null; };
/** Where an activity happens. On a travel day, whatever comes before the journey is still in the first town. */
export function placeOf(t: TripInput, o: Occasion): Place | null {
  if (o.place) return o.place;
  const from = leaving(t, o.date), trip = from && inOrder(t.occasions.filter(x => x.date === o.date)).find(x => x.activity === "travel");
  return trip && trip.id !== o.id && windowOf(o).from < windowOf(trip).from ? from : stopFor(t, o.date)?.place ?? null;
}
/** The town a journey starts from, when it is another one than where it ends. */
export const departure = (t: TripInput, o: Occasion) => { const p = o.activity === "travel" ? leaving(t, o.date) : null, to = placeOf(t, o); return p && to && placeKey(p) !== placeKey(to) ? p : null; };
/** Activities that now ask for something else: another time, place, activity or detail. A new name alone does not count. */
export function changed(before: TripInput, after: TripInput) {
  const key = (t: TripInput, o: Occasion) => { const p = placeOf(t, o), w = windowOf(o), a = profileOf(o); return JSON.stringify([o.date, o.activity, o.daypart, w.from, w.to, o.dress, p && placeKey(p), a.indoor, a.walk, a.effort, a.cover, o.transport ?? null]); };
  return after.occasions.filter(o => { const old = before.occasions.find(x => x.id === o.id); return old && key(before, old) !== key(after, o); }).map(o => o.id);
}
/** Every place and day the plan needs weather for. */
export function spots(t: TripInput) {
  const out = new Map<string, { date: string; place: Place | null }>(), add = (date: string, place: Place | null) => out.set(`${date}|${place ? placeKey(place) : ""}`, { date, place });
  const ds = dates(t.stops.map(s => s.from).sort()[0], t.stops.map(s => s.to).sort().at(-1)!);
  for (const d of ds) add(d, stopFor(t, d)?.place ?? null);
  for (const o of t.occasions) if (ds.includes(o.date)) { add(o.date, placeOf(t, o)); const d = departure(t, o); if (d) add(o.date, d); if (windowOf(o).to > 24) { const next = dates(o.date, "9999-12-31")[1]; add(next, placeOf(t, o)); } }
  return out;
}
export const weatherAt = (all: DayWeather[], date: string, p: Place | null) => all.find(w => w.date === date && w.place !== undefined && w.place === (p ? placeKey(p) : "")) ?? all.find(w => w.date === date && w.place === undefined);
