import { slotOf, type Item } from "../items";
import { family, lch, type Family } from "./colour";
/** What fashion reports agree on for one season. Written by hand and checked against the sources. It stops counting by itself after `until`, so an old list never passes for a new one. */
export type Trend = { id: string; name: string; types?: string[]; patterns?: string[]; colours?: Family[]; /** Darkest and lightest shade that counts, from 0 for black to 100 for white. Cream is not camel, and burgundy is not red. */ light?: [number, number]; /** Only counts on these parts. */ slots?: string[] };
export type Season = { name: string; from: string; until: string; checked: string; trends: Trend[]; sources: { name: string; url: string }[] };
const UPPER = ["base", "shirt", "mid", "outer"];
export const SEASONS: Season[] = [{
  name: "winter 2026-27", from: "2026-10-01", until: "2027-03-15", checked: "2026-12-27",
  trends: [
    { id: "checks", name: "checks and herringbone", patterns: ["check", "checked", "herringbone"] },
    { id: "leather", name: "leather jackets", types: ["Leather jacket"] },
    { id: "knits", name: "cable and patterned knits", types: ["Sweater", "Cardigan"], patterns: ["textured", "cable-knit", "patterned", "geometric"] },
    { id: "cardigans", name: "cardigans", types: ["Cardigan"] },
    { id: "camel", name: "camel and brown tones", colours: ["beige", "brown"], light: [15, 80], slots: UPPER },
    { id: "red", name: "bright red", colours: ["red"], light: [35, 70], slots: UPPER },
  ],
  sources: [
    { name: "Esquire Middle East", url: "https://www.esquireme.com/style/7-mens-fall-winter-2026-2027-trends-to-know" },
    { name: "Numéro", url: "https://numero.com/en/fashion/fashion-week-en/11-trends-spotted-at-the-fall-winter-2026-2027-mens-fashion-week/" },
    { name: "Style Arcade", url: "https://www.stylearcade.com/blog/mens-fashion-week-fall-winter-2026-27-trend-report" },
  ],
}];
export const seasonOn = (date: string) => SEASONS.find(s => date >= s.from && date <= s.until);
export type Look = Pick<Item, "category" | "subcategory" | "colour" | "pattern">;
/** Everything a trend names has to be true for the piece. */
export const isTrend = (t: Trend, i: Look) => (!t.types || t.types.includes(i.subcategory)) && (!t.patterns || t.patterns.includes(i.pattern)) && (!t.colours || t.colours.includes(family(i.colour))) && (!t.light || (lch(i.colour).L >= t.light[0] && lch(i.colour).L <= t.light[1])) && (!t.slots || t.slots.includes(slotOf(i)));
export const trendsIn = (date: string | undefined, items: Look[]) => (date ? seasonOn(date)?.trends ?? [] : []).filter(t => items.some(i => isTrend(t, i)));
