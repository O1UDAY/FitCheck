import activities from "../../../rules/activities.json";
import type { DayWeather, Hours, Part, TripInput } from "./types";
export const dates = (from: string, to: string) => { const out: string[] = []; for (let t = Date.parse(from + "T00:00Z"); t <= Date.parse(to + "T00:00Z") && out.length < 400; t += 864e5) out.push(new Date(t).toISOString().slice(0, 10)); return out; };
export const shift = (d: string, days: number) => new Date(Date.parse(d + "T00:00Z") + days * 864e5).toISOString().slice(0, 10);
type Daily = Record<string, (number | null)[]> & { time: string[] };
const blank = (date: string, note: string): DayWeather => ({ date, source: "unavailable", note, max: null, min: null, feelsMax: null, feelsMin: null, rain: null, rainChance: null, snow: null, wind: null, humidity: null, uv: null, elevation: null, code: null });
export const unavailable = blank;
const HOURLY: Record<keyof Hours, string> = { temp: "temperature_2m", feels: "apparent_temperature", rain: "precipitation", chance: "precipitation_probability", snow: "snowfall", wind: "wind_speed_10m", humidity: "relative_humidity_2m", uv: "uv_index", code: "weather_code" };
const empty = (): Hours => Object.fromEntries(Object.keys(HOURLY).map(k => [k, Array<number | null>(24).fill(null)])) as Hours;
function hoursByDay(raw: unknown) {
  const h = raw as Daily | undefined, out = new Map<string, Hours>();
  h?.time?.forEach((t, i) => { const d = t.slice(0, 10), n = +t.slice(11, 13); if (!out.has(d)) out.set(d, empty()); for (const [k, name] of Object.entries(HOURLY)) out.get(d)![k as keyof Hours][n] = h[name]?.[i] ?? null; });
  return out;
}
export function fromForecast(j: { daily?: unknown; hourly?: unknown; elevation?: number }): Map<string, DayWeather> {
  const d = j.daily as Daily | undefined, out = new Map<string, DayWeather>(), hours = hoursByDay(j.hourly);
  d?.time?.forEach((date, i) => {
    const v = (k: string) => d[k]?.[i] ?? null;
    // The last days of a forecast can arrive without temperatures. Those days are not a forecast.
    if (v("temperature_2m_max") == null || v("temperature_2m_min") == null) return;
    out.set(date, { date, source: "forecast", note: "Forecast from Open-Meteo", max: v("temperature_2m_max"), min: v("temperature_2m_min"), feelsMax: v("apparent_temperature_max"), feelsMin: v("apparent_temperature_min"), rain: v("precipitation_sum"), rainChance: v("precipitation_probability_max"), snow: v("snowfall_sum"), wind: v("wind_speed_10m_max"), humidity: v("relative_humidity_2m_mean"), uv: v("uv_index_max"), elevation: j.elevation ?? null, code: v("weather_code"), hours: hours.get(date) });
  });
  return out;
}
/** Averages the same week of the calendar over past years. Rain is the share of days that were wet, never a made-up daily forecast. */
export function fromClimate(date: string, years: { daily?: unknown; hourly?: unknown; elevation?: number }[]): DayWeather | null {
  const md = date.slice(5), near = (t: string) => Math.min(...[-1, 0, 1].map(k => Math.abs(Date.parse(t) - Date.parse(`${+t.slice(0, 4) + k}-${md === "02-29" ? "02-28" : md}`)))) / 864e5 <= 3, rows: Record<string, number[]> = {}; let n = 0, used = 0, wet = 0;
  for (const y of years) {
    const d = y.daily as Daily | undefined; let hit = false;
    d?.time?.forEach((t, i) => {
      if (!near(t) || d.temperature_2m_max?.[i] == null) return;
      hit = true; n++;
      if ((d.precipitation_sum?.[i] ?? 0) >= 3) wet++;
      for (const k of Object.keys(d)) if (k !== "time" && d[k][i] != null) (rows[k] ??= []).push(d[k][i] as number);
    });
    if (hit) used++;
  }
  if (n < 10) return null;
  const m = (k: string) => (rows[k]?.length ? Math.round((rows[k].reduce((a, b) => a + b, 0) / rows[k].length) * 10) / 10 : null);
  // The usual course of a day: each hour averaged over the same days. Rain by the hour is left out, because an average would look like a forecast.
  const sums = empty(), counts = empty(); let any = false;
  for (const y of years) for (const [d, h] of hoursByDay(y.hourly)) if (near(d)) for (const k of ["temp", "feels", "wind", "humidity"] as const) h[k].forEach((v, i) => { if (v != null) { any = true; sums[k][i] = (sums[k][i] ?? 0) + v; counts[k][i] = (counts[k][i] ?? 0) + 1; } });
  for (const k of ["temp", "feels", "wind", "humidity"] as const) sums[k] = sums[k].map((v, i) => (v == null ? null : Math.round((v / counts[k][i]!) * 10) / 10));
  return { hours: any ? sums : undefined, date, source: "climate", note: `Average of this week over ${used} past years, not a forecast`, max: m("temperature_2m_max"), min: m("temperature_2m_min"), feelsMax: m("apparent_temperature_max"), feelsMin: m("apparent_temperature_min"), rain: m("precipitation_sum"), rainChance: Math.round((wet / n) * 100), snow: m("snowfall_sum"), wind: m("wind_speed_10m_max"), humidity: m("relative_humidity_2m_mean"), uv: null, elevation: years.find(y => y.elevation != null)?.elevation ?? null, code: null };
}
export const fromManual = (date: string, m: { max: number; min: number; rain: boolean }): DayWeather => ({ ...blank(date, "Entered by you"), source: "manual", max: m.max, min: m.min, feelsMax: m.max, feelsMin: m.min, rain: m.rain ? 5 : 0, rainChance: null });
type Win = { from: number; to: number; part: Part };
const parts = activities.parts as Record<Part, { from: number; to: number; share: number }>;
/** What an outfit has to handle during one activity. Uses the hours of the activity when they are known, and the day's highest and lowest values otherwise. */
export function conditions(w: DayWeather | undefined, when: Part | Win, next?: DayWeather) {
  const win: Win = typeof when === "string" ? { ...parts[when], part: when } : when, dark = win.part === "evening" || win.part === "night";
  const pick = (k: keyof Hours) => { const out: number[] = []; for (let h = Math.floor(win.from); h < Math.ceil(win.to); h++) { const v = h < 24 ? w?.hours?.[k][h] : next?.hours?.[k][h - 24]; if (v != null) out.push(v); } return out; };
  const f = pick("feels"), T = pick("temp"), mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length, one = (n: number) => Math.round(n * 10) / 10;
  const hi = w?.feelsMax ?? w?.max ?? null, lo = w?.feelsMin ?? w?.min ?? null, share = parts[win.part].share, hourly = f.length > 0;
  // In the cold the chilliest hour counts more than the average one.
  const feels = hourly ? one(mean(f) < 18 ? (mean(f) + Math.min(...f)) / 2 : mean(f)) : hi == null || lo == null ? null : one(hi * share + lo * (1 - share));
  const temp = T.length ? one(mean(T)) : w?.max == null || w.min == null ? null : one(w.max * share + w.min * (1 - share));
  const sum = (k: keyof Hours, day: number | null) => { const v = pick(k); return v.length ? one(v.reduce((x, y) => x + y, 0)) : day; }, most = (k: keyof Hours, day: number | null) => { const v = pick(k); return v.length ? Math.max(...v) : day; };
  // For averages, plan for rain when at least four days in ten were wet.
  const snow = sum("snow", w?.snow ?? null), wetness = sum("rain", w?.rain ?? null);
  // The weather service counts melted snow as rain: 0.7 cm of snow is 1 mm of water.
  const rain = !w || w.source === "unavailable" ? null : w.source === "climate" ? ((w.rainChance ?? 0) >= 40 ? Math.max(3, w.rain ?? 0) : 0) : wetness == null ? null : one(Math.max(0, wetness - (snow ?? 0) / 0.7)), codes = pick("code");
  return {
    feels, temp, low: hourly ? one(Math.min(...f)) : null, high: hourly ? one(Math.max(...f)) : null, hourly, code: codes.length ? Math.max(...codes) : w?.code ?? null,
    facts: { rain_mm: rain, rain_chance: w?.source === "forecast" ? most("chance", w.rainChance) : null, snow_cm: w?.source === "climate" ? w.snow : snow, wind: most("wind", w?.wind ?? null), humidity: pick("humidity").length ? Math.round(mean(pick("humidity"))) : w?.humidity ?? null, uv: pick("uv").length ? most("uv", null) : dark ? null : w?.uv ?? null, swing: w?.max != null && w.min != null ? one(w.max - w.min) : null, elevation: w?.elevation ?? null, daypart: win.part },
  };
}
export const stopFor = (t: TripInput, date: string) => [...t.stops].reverse().find(s => date >= s.from && date <= s.to);
export const tripDates = (t: TripInput) => dates(t.stops.map(s => s.from).sort()[0], t.stops.map(s => s.to).sort().at(-1)!);
