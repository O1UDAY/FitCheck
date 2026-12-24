import data from "../../../rules/clothing.json";
export type Op = "<" | ">=" | "=" | "in";
export type Cond = { field: string; op: Op; value: number | string | string[]; unit?: string };
export type Match = { slot: string; waterproof?: boolean; windproof?: boolean; minWarmth?: number; activity?: string; types?: string[] };
export type Rule = { id: string; label: string; /** Eases off when the activity is indoors. */ outdoor?: boolean; priority: "essential" | "recommended"; why: string; missing: string; when: Cond[]; require: { any?: Match[]; /** Types that may not be worn. */ none?: string[]; minFormality?: number; minBreath?: number; slots?: string[] } };
export type Overrides = Record<string, { off?: boolean; value?: number }>;
export const RULES = data as unknown as {
  weights: Record<"colour" | "weather" | "style" | "formality" | "preference" | "pattern", number>; warmth: { below: number; min: number; max: number }[]; essentialWarmthBelow: number; avoidOverheatingAbove: number; degreesPerSensitivityStep: number;
  formality: Record<string, [number, number]>; rules: Rule[]; basics: { subcategory: string; perDay?: number; perTrip?: number; spare?: number }[]; modes: Record<Mode, { label: string; kilo: number; litre: number; piece: number; score: number; repeat: number; sweat: number }>;
};
export type Mode = "lightest" | "balanced" | "variety";
/** A user can switch a rule off or change its first number. */
export const withOverrides = (o: Overrides = {}) => RULES.rules.filter(r => !o[r.id]?.off).map(r => (o[r.id]?.value !== undefined && typeof r.when[0].value === "number" ? { ...r, when: [{ ...r.when[0], value: o[r.id].value! }, ...r.when.slice(1)] } : r));
export type Facts = Record<string, number | string | null>;
/** A condition on something we do not know never fires. Missing weather is not treated as good weather or bad weather. */
export const applies = (r: Rule, f: Facts) => r.when.every(c => { const v = f[c.field]; if (v == null) return false; return c.op === "=" ? v === c.value : c.op === "in" ? (c.value as string[]).includes(String(v)) : c.op === "<" ? v < c.value : v >= c.value; });
