import type { Place } from "./draw";
import type { P, Points } from "./points";
type Frame = { w: number; h: number };
/** Moves, sizes, stretches or turns a placed garment as a whole. Size and length are measured from the top, where clothes hang. */
export function adjust(p: Place, f: Frame, o: { dx?: number; dy?: number; size?: number; wide?: number; long?: number; turn?: number }): Place {
  const all = Object.values(p.to), xs = all.map(q => q[0] * f.w), ys = all.map(q => q[1] * f.h), cx = (Math.min(...xs) + Math.max(...xs)) / 2, top = Math.min(...ys), kx = (o.size ?? 1) * (o.wide ?? 1), ky = (o.size ?? 1) * (o.long ?? 1), a = ((o.turn ?? 0) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const map = ([x, y]: P): P => { const X = (x * f.w - cx) * kx, Y = (y * f.h - top) * ky; return [(cx + X * c - Y * s) / f.w + (o.dx ?? 0), (top + X * s + Y * c) / f.h + (o.dy ?? 0)]; };
  return { ...p, to: Object.fromEntries(Object.entries(p.to).map(([k, v]) => [k, map(v)])) as Points, push: p.push?.map(e => ({ ...e, at: map(e.at) })), hide: p.hide?.map(h => ({ ...h, pts: h.pts.map(map) })) };
}
/** Points kept as shares of one picture, given as shares of a part of it, and back. */
export const into = (p: Points, b: number[]): Points => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [(v[0] - b[0]) / b[2], (v[1] - b[1]) / b[3]] as P]));
export const outOf = (p: Points, b: number[]): Points => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [b[0] + v[0] * b[2], b[1] + v[1] * b[3]] as P]));
