import type { Candidate, Gap } from "../style/score";
import type { Mode } from "../style/rules";
export type Place = { name: string; region: string; country: string; lat: number; lon: number; elevation: number | null; timezone: string };
export type Stop = { place: Place; from: string; to: string };
export type Part = "day" | "morning" | "afternoon" | "evening" | "night";
export type Setting = "indoor" | "outdoor" | "mixed";
/** One thing to dress for. Everything after "dress" is optional, so trips saved before those fields existed still work. */
export type Occasion = {
  id: string; date: string; daypart: Part; activity: string; dress: number | null;
  title?: string; start?: string | null; end?: string | null; place?: Place | null; indoor?: Setting | null; walkKm?: number | null; effort?: number | null; transport?: string | null; cover?: boolean | null;
};
export type Extra = { name: string; g: number; l: number };
export type TripInput = {
  name: string; stops: Stop[]; occasions: Occasion[]; bag: { kind: "backpack" | "suitcase"; litres: number; maxKg: number }; laundryEvery: number | null; styles: string[]; colours: string[]; sensitivity: number; mode: Mode;
  mustCarry: string[]; exclude: string[]; extras: Extra[]; accepted: string[]; manual: Record<string, { max: number; min: number; rain: boolean }>;
};
export type Source = "forecast" | "climate" | "manual" | "unavailable";
type N = number | null;
/** 24 values each, one per local hour. */
export type Hours = { temp: N[]; feels: N[]; rain: N[]; chance: N[]; snow: N[]; wind: N[]; humidity: N[]; uv: N[]; code: N[] };
export type DayWeather = { date: string; place?: string; source: Source; note: string; max: N; min: N; feelsMax: N; feelsMin: N; rain: N; rainChance: N; snow: N; wind: N; humidity: N; uv: N; elevation: N; code: N; hours?: Hours };
export type Option = Candidate & { adds: string[]; addsG: number };
export type Missing = { rule: string; label: string; missing: string; essential: boolean; note: string };
/** "sig" sums up what the activity asks for. While it stays the same, a new plan keeps the outfit. */
export type Chosen = { occasion: string; outfit: Candidate; locked: boolean; alternative: { label: string; ids: string[]; note: string } | null; layering: string[]; sig?: string; options?: Option[]; missing?: Missing[]; styling?: string[] };
export type PackItem = { id: string; qty: number; packedQty: number; worn: boolean; days: string[]; g: number; l: number; estimated: boolean; optional?: boolean };
export type PackBasic = { key: string; name: string; qty: number; owned: number; itemId: string | null; g: number; l: number };
export type Conflict = { title: string; detail: string; fix: { label: string; patch: "capacity" | "bag" | "weight" | "laundry" | "accept" | "mode" | "none"; value?: number | string }[] };
export type Plan = { status: "ready" | "best-found" | "conflict"; chosen: Chosen[]; items: PackItem[]; basics: PackBasic[]; totals: { packedG: number; packedL: number; wornG: number; pieces: number }; conflicts: Conflict[]; gaps: (Gap & { occasions: string[] })[]; notes: string[]; madeAt: string; sig?: string };
