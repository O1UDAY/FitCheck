import type { Item } from "./items";
import { shift } from "./trips/weather";
export const PERIODS = { "7 days": 7, "30 days": 30, "3 months": 91, "12 months": 365, "All time": 0 } as const;
export type Period = keyof typeof PERIODS;
export type Log = { wears: { id: string; date: string }[]; outfits: { ids: string[]; date: string }[]; since: string | null };
/** What was worn in a period. "All time" also counts wears from before single days were kept. */
export function period(items: Item[], log: Log, p: Period, now: string) {
  const own = items.filter(i => i.category !== "basics" && i.laundry !== "gone"), from = PERIODS[p] ? shift(now, 1 - PERIODS[p]) : "", n = new Map<string, number>();
  if (from) for (const w of log.wears) { if (w.date >= from) n.set(w.id, (n.get(w.id) ?? 0) + 1); } else for (const i of own) if (i.wear_count) n.set(i.id, i.wear_count);
  const worn = own.filter(i => n.has(i.id)).map(item => ({ item, n: n.get(item.id)! })).sort((a, b) => b.n - a.n || a.item.name.localeCompare(b.item.name)), days = new Set(log.outfits.filter(o => o.date >= from).map(o => o.date + o.ids.slice().sort().join()));
  return { own: own.length, worn, share: own.length ? worn.length / own.length : 0, outfits: days.size, wears: worn.reduce((s, w) => s + w.n, 0), added: own.filter(i => !from || i.created_at.slice(0, 10) >= from) };
}
/** Pieces nobody has touched for half a year. New ones get a month first, and clothes packed away are resting on purpose. */
export const resting = (items: Item[], now: string) => items.filter(i => i.category !== "basics" && !["gone", "stored"].includes(i.laundry) && (i.last_worn ? String(i.last_worn).slice(0, 10) < shift(now, -182) : i.wear_count === 0 && i.created_at.slice(0, 10) < shift(now, -30))).sort((a, b) => String(a.last_worn ?? "").localeCompare(String(b.last_worn ?? "")));
