import { type Kind, type P, type Points } from "./points";
/** The filled part of a garment picture on a small grid. */
export type Shape = { w: number; h: number; on: Uint8Array };
/**
 * Starting points read from the outline of a garment: the gap under each arm, the ends of the sleeves, the gap between the legs.
 * Plain geometry. Where a sleeve lies on the body no gap shows, and the side is taken straight up from the hem. It returns null when the shape cannot be read.
 */
export function fromOutline(kind: Kind, s: Shape): Points | null { const r = kind === "top" ? top(s) : kind === "bottom" ? bottom(s) : null; return r && Object.fromEntries(Object.entries(r).map(([k, v]) => [k, [clamp(v[0] / s.w), clamp(v[1] / s.h)] as P])); }
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const at = (s: Shape, x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.on[y * s.w + x] === 1;
/** The filled stretches of one row, without specks. */
function runs(s: Shape, y: number): P[] { const out: P[] = []; for (let x = 0, a = -1; x <= s.w; x++) { const f = at(s, x, y); if (f && a < 0) a = x; if (!f && a >= 0) { if (x - a > s.w * 0.02) out.push([a, x - 1]); a = -1; } } return out; }
const first = (s: Shape, x: number) => { for (let y = 0; y < s.h; y++) if (at(s, x, y)) return y; return s.h; }, last = (s: Shape, x: number) => { for (let y = s.h - 1; y >= 0; y--) if (at(s, x, y)) return y; return -1; };
function top(s: Shape): Points | null {
  const { w, h } = s, base = runs(s, Math.round(h * 0.8)).sort((a, b) => Math.abs(a[0] + a[1] - w) - Math.abs(b[0] + b[1] - w))[0]; if (!base) return null; const cx = Math.round((base[0] + base[1]) / 2), hem = last(s, cx);
  // The collar is the highest place on each side of the middle, at its outer edge.
  const collar = (o: number): P => { const c: P[] = []; for (let d = Math.round(w * 0.04); d < w * 0.27; d++) c.push([cx + o * d, first(s, cx + o * d)]); const y = Math.min(...c.map(p => p[1])); return c.filter(p => p[1] <= y + h * 0.025).at(-1)!; }, kL = collar(-1), kR = collar(1), nL = kL[0], nR = kR[0]; if (hem < h * 0.4) return null;
  // The underarm is the first place beside the body where the outline turns back up. Further out comes the slanted end of a sleeve.
  const arm = (o: number): P | null => { let best: P | null = null, past = false; for (let d = Math.round(w * 0.12); d < w * 0.46 && !past; d++) { const x = cx + o * d; for (let y = Math.round(h * 0.17); y < h * 0.62; y++) if (at(s, x, y) && !at(s, x, y + 1)) { let gap = 0; while (gap < h * 0.03 && y + 1 + gap < h && !at(s, x, y + 1 + gap)) gap++; if (gap >= h * 0.03 - 1) { if (!best || y < best[1] - 1) best = [x, y]; else if (y > best[1] + h * 0.03) past = true; break; } } } return best; };
  const at0 = (k: number) => { const y = Math.round(hem - h * k); return { y, q: runs(s, y).find(q => q[0] <= cx && q[1] >= cx) ?? [cx, cx] as P }; }, a7 = at0(0.07), a3 = at0(0.03), { y: low, q: row } = a7.q[1] - a7.q[0] > (a3.q[1] - a3.q[0]) * 1.12 && a3.q[1] - a3.q[0] > w * 0.4 ? a3 : a7;
  let uL = arm(-1), uR = arm(1); if (uL && uR && Math.abs(uL[1] - uR[1]) > h * 0.12) { if (uL[1] > uR[1]) uL = null; else uR = null; }
  // One arm lying differently: the other side is mirrored. Neither side open: straight up from the hem.
  const flip = (u: P): P => [2 * cx - u[0], u[1]], hw = Math.min(w * 0.34, Math.max(w * 0.2, (row[1] - row[0]) / 2)); if (!uL && !uR) { uL = [cx - hw, h * 0.38]; uR = [cx + hw, h * 0.38]; } uL ??= flip(uR!); uR ??= flip(uL);
  const edge = (o: number, u: P) => { let x = cx; while (at(s, x + o, low) && (x - u[0]) * o < w * 0.1) x += o; return x; }, hL = edge(-1, uL), hR = edge(1, uR), foot = (x: number, o: number) => Math.max(low, last(s, Math.round(x - o * w * 0.015)));
  const D: Points = { neckL: kL, neckR: kR, neckF: [cx, Math.min(h * 0.24, Math.max(first(s, cx), (kL[1] + kR[1]) / 2 + (nR - nL) * 0.42))], uaL: uL, uaR: uR, hemL: [hL, foot(hL, -1)], hemR: [hR, foot(hR, 1)], hemF: [cx, hem] };
  for (const [n, o, u, hx] of [["L", -1, uL, hL], ["R", 1, uR, hR]] as const) {
    const sx = Math.round(u[0] - o * w * 0.01), sy = first(s, sx); if (sy >= u[1]) return null; D["sh" + n] = [sx, sy];
    const all: P[] = [], side = (y: number) => (y < u[1] ? u[0] : u[0] + ((hx - u[0]) * (y - u[1])) / Math.max(1, low - u[1])); for (let y = sy; y < h; y++) for (let x = 0; x < w; x++) if (at(s, x, y) && (x - side(y)) * o > w * 0.008) all.push([x, y]);
    const pts = joined(all, s.w);
    if (pts.length < w * h * 0.008) return null; const root: P = [sx, (sy + u[1]) / 2], far = [...pts].sort((a, b) => Math.hypot(b[0] - root[0], b[1] - root[1]) - Math.hypot(a[0] - root[0], a[1] - root[1])).slice(0, Math.max(8, Math.round(pts.length * 0.12))), mid: P = [far.reduce((t, p) => t + p[0], 0) / far.length, far.reduce((t, p) => t + p[1], 0) / far.length], l = Math.hypot(mid[0] - root[0], mid[1] - root[1]) || 1, d: P = [(mid[0] - root[0]) / l, (mid[1] - root[1]) / l], n2: P = [d[1], -d[0]];
    const m = pts.map(p => ({ p, a: (p[0] - root[0]) * d[0] + (p[1] - root[1]) * d[1], b: ((p[0] - root[0]) * n2[0] + (p[1] - root[1]) * n2[1]) * o })), end = m.reduce((t, p) => Math.max(t, p.a), 0), corner = (k: number) => m.reduce((t, p) => (p.a + p.b * k > t.a + t.b * k ? p : t), m[0]).p, outer = (list: typeof m) => list.reduce((t, p) => (p.b > t.b ? p : t)).p, half = m.filter(p => Math.abs(p.a - end * 0.55) < end * 0.04); if (!half.length) return null;
    D["co" + n] = corner(0.75); D["ci" + n] = corner(-0.75); D["el" + n] = outer(half);
  }
  return D;
}
/** The largest connected group of points. */
function joined(all: P[], w: number): P[] { const left = new Map(all.map(p => [p[1] * w + p[0], p])); let best: P[] = []; for (const p of all) { if (!left.has(p[1] * w + p[0])) continue; const g = [p]; left.delete(p[1] * w + p[0]); for (let i = 0; i < g.length; i++) { const [x, y] = g[i]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = left.get((y + b) * w + x + a); if (n && Math.abs(n[0] - x) < 2) { left.delete((y + b) * w + x + a); g.push(n); } } } if (g.length > best.length) best = g; } return best; }
function bottom(s: Shape): Points | null {
  const { w, h } = s, mid = w / 2; let c = -1; for (let y = Math.round(h * 0.12); y < h * 0.9 && c < 0; y++) { let k = 0; while (k < h * 0.05 && gapAt(s, y + k, mid)) k++; if (k >= h * 0.05 - 1) c = y; } if (c < 0) return null;
  const g = gapAt(s, c + 2, mid)!, a = runs(s, Math.round(h * 0.02)), low = Math.round(h * 0.97), knee = Math.round(c + (h - c) * 0.45), l = runs(s, low), k = runs(s, knee), gl = gapAt(s, low, mid), gk = gapAt(s, knee, mid); if (!a.length || !gl || !gk || l.length < 2 || k.length < 2) return null;
  return { waistL: [a[0][0], h * 0.01], waistR: [a.at(-1)![1], h * 0.01], crotch: [(g[0] + g[1]) / 2, c], koL: [k[0][0], knee], kiL: [gk[0], knee], kiR: [gk[1], knee], koR: [k.at(-1)![1], knee], hoL: [l[0][0], h * 0.99], hiL: [gl[0], h * 0.99], hiR: [gl[1], h * 0.99], hoR: [l.at(-1)![1], h * 0.99] };
}
/** The empty stretch between the legs on one row. */
function gapAt(s: Shape, y: number, mid: number): P | null { const r = runs(s, Math.min(s.h - 1, y)); for (let i = 1; i < r.length; i++) if (Math.abs((r[i - 1][1] + r[i][0]) / 2 - mid) < s.w * 0.16 && r[i][0] - r[i - 1][1] > 1) return [r[i - 1][1], r[i][0]]; return null; }
