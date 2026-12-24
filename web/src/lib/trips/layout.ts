/** Places folded blocks in an open bag. Lengths are in decimetres, so one litre is one cubic unit. */
export type Block = { key: string; l: number; pos: number[] | null };
export type Placed = { key: string; x: number; y: number; z: number; w: number; d: number; h: number };
export function innerSize(kind: "suitcase" | "backpack", litres: number) { const [x, z, y] = kind === "suitcase" ? [5.5, 3.8, 2.2] : [3.1, 5, 2], k = Math.cbrt(litres / (x * y * z)); return { X: x * k, Z: z * k, Y: y * k }; }
const EPS = 0.02;
const hits = (a: Placed, x: number, z: number, w: number, d: number) => Math.abs(a.x - x) < (a.w + w) / 2 - EPS && Math.abs(a.z - z) < (a.d + d) / 2 - EPS;
const floor = (all: Placed[], x: number, z: number, w: number, d: number) => all.reduce((m, a) => (hits(a, x, z, w, d) ? Math.max(m, a.y + a.h) : m), 0);
/** Footprint for a volume: small things take a quarter cell, bulky ones spread over two cells. */
export function footprint(l: number, X: number, Z: number) { const wide = X > Z, cw = X / (wide ? 3 : 2), cd = Z / (wide ? 2 : 3), tall = l / (cw * cd); let w = cw, d = cd; if (tall < 0.14) { w /= 2; d /= 2; } else if (tall > 0.8) { if (wide) w *= 2; else d *= 2; } return { w, d, h: Math.max(0.1, l / (w * d)) }; }
/** Saved positions are fractions of the inside: x and z from -0.5 to 0.5, and the height when it was put down, which only sets the order. */
export function layout(blocks: Block[], X: number, Z: number): Placed[] {
  const out: Placed[] = [], clamp = (v: number, m: number) => Math.min(m, Math.max(-m, v));
  const put = (b: Block, x: number, z: number) => { const f = footprint(b.l, X, Z), cx = clamp(x, (X - f.w) / 2), cz = clamp(z, (Z - f.d) / 2); out.push({ key: b.key, x: cx, z: cz, y: floor(out, cx, cz, f.w, f.d), ...f }); };
  for (const b of blocks.filter(b => b.pos).sort((a, c) => a.pos![1] - c.pos![1] || a.key.localeCompare(c.key))) put(b, b.pos![0] * X, b.pos![2] * Z);
  for (const b of blocks.filter(b => !b.pos).sort((a, c) => c.l - a.l || a.key.localeCompare(c.key))) { const [x, z] = spot(out, b.l, X, Z); put(b, x, z); }
  return out;
}
/** The free place whose top would be lowest, working from the hinge side outwards. */
export function spot(all: Placed[], l: number, X: number, Z: number): [number, number] {
  const f = footprint(l, X, Z), nx = Math.max(1, Math.round(X / f.w)), nz = Math.max(1, Math.round(Z / f.d)); let best: [number, number] = [0, 0], low = Infinity;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = nx === 1 ? 0 : -X / 2 + f.w / 2 + (i * (X - f.w)) / (nx - 1), z = nz === 1 ? 0 : -Z / 2 + f.d / 2 + (j * (Z - f.d)) / (nz - 1), y = floor(all, x, z, f.w, f.d); if (y < low - EPS) { low = y; best = [x, z]; } }
  return best;
}
/** How far the lid stays up, in radians, because something is higher than the rim. */
export const lidRest = (all: Placed[], Y: number, Z: number) => all.reduce((m, a) => (a.y + a.h > Y + 0.05 ? Math.max(m, Math.atan2(a.y + a.h - Y, Math.max(0.2, a.z - a.d / 2 + Z / 2))) : m), 0);
