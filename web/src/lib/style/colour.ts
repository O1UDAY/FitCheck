import table from "../../../rules/colour.json";
export type Family = "black" | "white" | "grey" | "navy" | "blue" | "green" | "olive" | "yellow" | "orange" | "red" | "pink" | "purple" | "brown" | "beige";

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** Remembers answers, because the same few colours are compared thousands of times. Starts over when it grows large. */
function kept<T>(work: (key: string) => T): (key: string) => T { const m = new Map<string, T>(); return key => { let v = m.get(key); if (v === undefined) { if (m.size > 20_000) m.clear(); v = work(key); m.set(key, v); } return v; }; }
export const lch = kept(lchOf);
export const family = kept(familyOf);
const scored = kept((k: string) => { const [a, b] = k.split("|"); return pairOf(a, b); });
export const pairScore = (a: string, b: string) => scored(a + "|" + b);
/** Lightness 0-100, chroma and hue in the CIELAB space, where equal distances look about equally different. */
function lchOf(hex: string) {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map(v => lin(v / 255));
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  const L = 116 * y - 16, a = 500 * (x - y), B = 200 * (y - z);
  return { L, a, b: B, C: Math.hypot(a, B), h: (Math.atan2(B, a) * 180 / Math.PI + 360) % 360 };
}
function familyOf(hex: string): Family {
  const { L, C, h } = lch(hex);
  if (L < 17 && C < (h > 120 && h < 200 ? 7 : 14)) return "black"; // Dark green keeps its name, because it stays green in daylight.
  if (C < 7) return L > 86 ? "white" : L < 20 ? "black" : "grey";
  if (h > 235 && h < 300 && L < 32) return "navy";
  if (h > 55 && h < 112 && C < 26 && L > 62) return L > 90 ? "white" : "beige";
  if (h > 88 && h < 135 && L < 62 && C < 45) return "olive";
  if (h > 40 && h < 88 && L < 64 && C < 58) return "brown";
  if (C > 45 && (h >= 325 || h < 5)) return "pink";
  if (h < 14 || h >= 340) return L > 62 ? "pink" : "red";
  if (h < 46) return L > 72 ? "pink" : "red";
  if (h < 75) return "orange";
  if (h < 112) return "yellow";
  if (h < 195) return "green";
  if (h < 300) return C < 9 ? "grey" : "blue";
  return "purple";
}
export const NEUTRAL = new Set<Family>(["black", "white", "grey", "navy", "beige", "brown"]);
const pairs = table.pairs as Record<string, number>;
function pairOf(a: string, b: string): { score: number; why: string } {
  const fa = family(a), fb = family(b), A = lch(a), B = lch(b), dL = Math.abs(A.L - B.L);
  if (fa === fb) return dL > 14 ? { score: 0.86, why: `two shades of ${fa}` } : { score: NEUTRAL.has(fa) ? 0.78 : 0.6, why: `${fa} on ${fa}` };
  const t = pairs[`${fa}+${fb}`] ?? pairs[`${fb}+${fa}`];
  if (t !== undefined) return { score: Math.min(1, t + (dL > 30 ? 0.03 : 0)), why: `${fa} with ${fb}` };
  if (NEUTRAL.has(fa) || NEUTRAL.has(fb)) return { score: 0.8, why: `${fa} with ${fb}, one of them neutral` };
  const d = Math.min(Math.abs(A.h - B.h), 360 - Math.abs(A.h - B.h)), muted = 1 - Math.min(1, (A.C + B.C) / 160);
  // In this colour space blue and orange, or yellow and violet, are about 130 to 180 degrees apart.
  const hue = d < 35 ? 0.8 : d < 75 ? 0.5 : d < 125 ? 0.55 : 0.76;
  return { score: Math.min(1, hue + muted * 0.2), why: d < 35 ? `${fa} and ${fb} are neighbours` : d >= 125 ? `${fa} and ${fb} are opposites` : `${fa} with ${fb}` };
}
export function paletteScore(colours: string[]) {
  if (colours.length < 2) return { score: 0.8, why: "a single colour" };
  let sum = 0, worst = 1, n = 0, best = { score: 0, why: "" };
  for (let i = 0; i < colours.length; i++) for (let j = i + 1; j < colours.length; j++) { const p = pairScore(colours[i], colours[j]); sum += p.score; n++; worst = Math.min(worst, p.score); if (p.score > best.score) best = p; }
  const loud = new Set(colours.map(family).filter(f => !NEUTRAL.has(f))).size;
  return { score: Math.max(0, 0.65 * (sum / n) + 0.35 * worst - Math.max(0, loud - 2) * 0.12), why: best.why };
}
/** Main colours of a picture by repeated averaging (k-means). Ordinary image processing, no model. */
export function dominant(px: Uint8ClampedArray | Uint8Array, k = 5) {
  const pts: number[][] = [];
  const step = Math.max(1, Math.floor(px.length / 4 / 6000)) * 4;
  for (let i = 0; i < px.length; i += step) if (px[i + 3] > 200) pts.push([px[i], px[i + 1], px[i + 2]]);
  if (!pts.length) return [];
  const lum = (p: number[]) => p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11;
  pts.sort((a, b) => lum(a) - lum(b));
  let c = Array.from({ length: k }, (_, i) => [...pts[Math.floor(((i + 0.5) / k) * pts.length)]]);
  let own: number[] = [];
  for (let it = 0; it < 10; it++) {
    own = pts.map(p => { let b = 0, bd = Infinity; c.forEach((q, i) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; b = i; } }); return b; });
    c = c.map((old, i) => { const m = pts.filter((_, j) => own[j] === i); return m.length ? [0, 1, 2].map(x => m.reduce((s, p) => s + p[x], 0) / m.length) : old; });
  }
  const out = c.map((q, i) => ({ hex: "#" + q.map(v => Math.round(v).toString(16).padStart(2, "0")).join(""), share: own.filter(o => o === i).length / pts.length })).filter(x => x.share > 0.04).sort((a, b) => b.share - a.share);
  // Light and shadow on one fabric are the same colour, so close shades are merged.
  const merged: typeof out = [];
  for (const x of out) { const a = lch(x.hex), m = merged.find(y => { const b = lch(y.hex); return Math.hypot(a.a - b.a, a.b - b.b) < 14 && Math.abs(a.L - b.L) < 30; }); if (m) m.share += x.share; else merged.push(x); }
  return merged;
}
