import "server-only";
import { z } from "zod";
import type { DayWeather, Place, TripInput } from "../trips/types";
import { placeKey, spots } from "../trips/itinerary";
import { fromClimate, fromForecast, fromManual, shift, unavailable } from "../trips/weather";
import { one, q } from "./db";

// https://open-meteo.com. Free for non-commercial use, data under CC BY 4.0. Only a place's coordinates and dates are sent.
const HOSTS = { geo: process.env.GEOCODING_URL || "https://geocoding-api.open-meteo.com/v1/search", fc: process.env.FORECAST_URL || "https://api.open-meteo.com/v1/forecast", ar: process.env.ARCHIVE_URL || "https://archive-api.open-meteo.com/v1/archive" };
const DAILY = "temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,snowfall_sum,wind_speed_10m_max,relative_humidity_2m_mean";
const HOURLY = "temperature_2m,apparent_temperature,wind_speed_10m,relative_humidity_2m";
const YEARS = 5;
async function get<T>(url: string, params: Record<string, string>, hours: number): Promise<T> {
  const u = `${url}?${new URLSearchParams(params)}`;
  const hit = await one<{ data: T }>("select data from weather_cache where key=$1 and fetched_at>now()-make_interval(mins=>$2)", [u, Math.round(hours * 60)]);
  if (hit) return hit.data;
  const r = await fetch(u, { signal: AbortSignal.timeout(12_000) });
  if (!r.ok) throw new Error(`The weather service answered with error ${r.status}: ${(await r.text().catch(() => "")).slice(0, 200)}`);
  const data = (await r.json()) as T;
  await q("insert into weather_cache(key,data) values ($1,$2) on conflict (key) do update set data=excluded.data,fetched_at=now()", [u, JSON.stringify(data)]);
  return data;
}
export async function searchPlaces(name: string): Promise<(Place & { pop: number })[]> {
  type R = { results?: { name: string; admin1?: string; country?: string; latitude: number; longitude: number; elevation?: number; timezone?: string; population?: number }[] };
  const j = await get<R>(HOSTS.geo, { name, count: "8", language: "en", format: "json" }, 720);
  return (j.results ?? []).map(r => ({ name: r.name, region: r.admin1 ?? "", country: r.country ?? "", lat: r.latitude, lon: r.longitude, elevation: r.elevation ?? null, timezone: r.timezone ?? "UTC", pop: r.population ?? 0 }));
}
async function climate(p: Place, days: string[]) {
  const first = days[0], last = days.at(-1)!, thisYear = new Date().getUTCFullYear(), out: DayWeather[] = [];
  const got = await Promise.allSettled(Array.from({ length: YEARS }, (_, n) => {
    const y = thisYear - 1 - n, move = (d: string, by: number) => shift(`${y + (+d.slice(0, 4) - +first.slice(0, 4))}-${d.slice(5) === "02-29" ? "02-28" : d.slice(5)}`, by);
    let end = move(last, 3); const limit = shift(new Date().toISOString().slice(0, 10), -6); if (end > limit) end = limit;
    const start = move(first, -3); if (start >= end) return Promise.reject(new Error("no data yet"));
    return get<object>(HOSTS.ar, { latitude: String(p.lat), longitude: String(p.lon), start_date: start, end_date: end, daily: DAILY, hourly: HOURLY, timezone: p.timezone }, 24 * 60);
  }));
  const ok = got.flatMap(g => (g.status === "fulfilled" ? [g.value] : []));
  for (const d of days) out.push(fromClimate(d, ok) ?? unavailable(d, "Neither a forecast nor past weather could be loaded"));
  return out;
}
/** The service limits requests by address, and a hosted site shares its address with many others. The visitor's browser can then ask instead. */
const series = z.object({ time: z.array(z.string().max(16)).max(400) }).catchall(z.array(z.number().nullable()).max(400));
export const browserForecasts = z.record(z.string().max(20), z.object({ elevation: z.number().optional(), daily: series, hourly: series }).nullable()).refine(r => Object.keys(r).length <= 20, "Too many places");
export type BrowserForecasts = z.infer<typeof browserForecasts>;
export const NOT_LOADED = "The forecast could not be loaded";
const forecastQuery = (p: Place) => ({ latitude: String(p.lat), longitude: String(p.lon), daily: `${DAILY},precipitation_probability_max,uv_index_max,weather_code`, hourly: `${HOURLY},precipitation,precipitation_probability,snowfall,uv_index,weather_code`, forecast_days: "16", timezone: p.timezone });
/** One entry for every place and day in the itinerary. `ask` lists the forecasts a browser could still fetch. What a browser sends is used for its own trip only and never enters the shared cache. */
export async function loadWeather(trip: TripInput, sent: BrowserForecasts = {}): Promise<{ weather: DayWeather[]; ask: { key: string; url: string }[] }> {
  const ask: { key: string; url: string }[] = [];
  const res = new Map<string, DayWeather>(), all = spots(trip), groups = new Map<string, { place: Place; days: string[] }>();
  for (const [k, { date, place }] of all) {
    if (trip.manual[date]) res.set(k, fromManual(date, trip.manual[date]));
    else if (!place) res.set(k, unavailable(date, "No destination is set for this day"));
    else { const g = groups.get(placeKey(place)) ?? { place, days: [] }; g.days.push(date); groups.set(placeKey(place), g); }
  }
  await Promise.all([...groups].map(async ([key, { place: p, days }]) => {
    days.sort(); let fc = new Map<string, DayWeather>(), failed = false; const put = (w: DayWeather) => res.set(`${w.date}|${key}`, w);
    const soon = Date.parse(days[0]) - Date.now() < 17 * 864e5;
    if (soon && sent[key]) fc = fromForecast(sent[key]);
    else if (soon && key in sent) failed = true;
    else if (soon) try { fc = fromForecast(await get(HOSTS.fc, forecastQuery(p), 1)); } catch (e) { failed = true; console.error("Forecast not loaded:", (e as Error).message); ask.push({ key, url: `${HOSTS.fc}?${new URLSearchParams(forecastQuery(p))}` }); }
    const rest = days.filter(d => !fc.has(d));
    for (const d of days) if (fc.has(d)) put(fc.get(d)!);
    if (rest.length) for (const w of await climate(p, rest)) put(failed && w.source === "climate" ? { ...w, note: `${w.note}. ${NOT_LOADED}` } : w);
  }));
  return { ask, weather: [...all].map(([k, { place }]) => ({ ...res.get(k)!, place: place ? placeKey(place) : "" })) };
}
