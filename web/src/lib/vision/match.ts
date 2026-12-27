/** Gives a redrawn garment the colour of the real one. Works on the main colour, so prints and logos in other colours stay as they are. */
type Lab = [number, number, number];
const lin = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const out8 = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);
const toLab = (r: number, g: number, b: number): Lab => { const R = lin[r], G = lin[g], B = lin[b], l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B), m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B), s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const fromLab = ([L, a, b]: Lab) => { const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3; return [out8(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), out8(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), out8(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)]; };
const middle = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1] ?? 0;
/** The main colour: the middle of the largest group of alike pixels. */
export function mainColour(d: Uint8ClampedArray): Lab | null {
  const px: Lab[] = [], step = 4 * Math.max(1, Math.floor(d.length / 4 / 30000)); for (let i = 0; i < d.length; i += step) if (d[i + 3] > 240) px.push(toLab(d[i], d[i + 1], d[i + 2]));
  if (px.length < 50) return null; const bins = new Map<string, number>(), key = (p: Lab) => `${Math.round(p[0] / 0.14)},${Math.round(p[1] / 0.05)},${Math.round(p[2] / 0.05)}`;
  for (const p of px) bins.set(key(p), (bins.get(key(p)) ?? 0) + 1);
  const top = [...bins].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number), c: Lab = [top[0] * 0.14, top[1] * 0.05, top[2] * 0.05], near = px.filter(p => Math.abs(p[0] - c[0]) < 0.16 && Math.hypot(p[1] - c[1], p[2] - c[2]) < 0.07);
  return [middle(near.map(p => p[0])), middle(near.map(p => p[1])), middle(near.map(p => p[2]))];
}
export function matchColour(drawn: Uint8ClampedArray, real: Uint8ClampedArray) {
  const a = mainColour(drawn), b = mainColour(real); if (!a || !b) return drawn;
  const by: Lab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; if (Math.hypot(...by) < 0.006) return drawn;
  for (let i = 0; i < drawn.length; i += 4) { if (!drawn[i + 3]) continue; const p = toLab(drawn[i], drawn[i + 1], drawn[i + 2]), far = Math.hypot(p[1] - a[1], p[2] - a[2]) / 0.08, deep = Math.max(0, Math.abs(p[0] - a[0]) - 0.18) / 0.16, w = Math.exp(-far * far - deep * deep); if (w < 0.01) continue; const c = fromLab([Math.min(1, p[0] + by[0] * w), p[1] + by[1] * w, p[2] + by[2] * w]); drawn[i] = c[0]; drawn[i + 1] = c[1]; drawn[i + 2] = c[2]; }
  return drawn;
}
