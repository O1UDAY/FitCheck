import { MARKS, WORN } from "../figure";
import { slotOf, type Anchors, type Item } from "../items";
export type P = [number, number];
export type Pose = Record<string, [number, number, number]>;
export type Skel = Record<string, P>;
export type Map2 = (p: P) => P;
export const JOINTS = ["lShoulder", "rShoulder", "lElbow", "rElbow", "lWrist", "rWrist", "lHip", "rHip", "lKnee", "rKnee", "lAnkle", "rAnkle"];
const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k], sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]], mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const len = (a: P) => Math.hypot(a[0], a[1]), dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1], unit = (a: P): P => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; }, perp = (a: P): P => [-a[1], a[0]];
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a || 1))); return t * t * (3 - 2 * t); };
const mid = (a: P, b: P) => mix(a, b, 0.5);

/** Turns detected joints into the points clothes hang from. Joints sit inside the body, so hips are widened and raised to the waistband. */
export function bodySkeleton(pose: Pose): Skel {
  const s: Skel = Object.fromEntries(Object.entries(pose).map(([k, v]) => [k, [v[0], v[1]] as P])); if (!s.lShoulder || !s.rShoulder || !s.lHip || !s.rHip) return s;
  const sm = mid(s.lShoulder, s.rShoulder), sw = len(sub(s.rShoulder, s.lShoulder)), hm = mid(s.lHip, s.rHip), hd = unit(sub(s.rHip, s.lHip)), hw = Math.max(len(sub(s.rHip, s.lHip)), sw * 0.71) / 2, up = sub(sm, hm);
  s.lShoulder = mix(sm, s.lShoulder, 1.08); s.rShoulder = mix(sm, s.rShoulder, 1.08); const c = add(hm, up, 0.08);
  s.lHip = add(c, hd, -hw); s.rHip = add(c, hd, hw); return s;
}
/** The same points on the garment picture, in pixels of that picture. */
export function garmentSkeleton(item: Item, w: number, h: number, found?: Anchors | null): Skel {
  const own = item.anchors ?? (item.sample_key && MARKS[WORN[item.sample_key] ?? item.sample_key]) ?? found; return Object.fromEntries(Object.entries(own ?? {}).map(([k, v]) => [k, [v[0] * w, v[1] * h] as P]));
}
type Trunk = { at: (v: number) => P; half: (v: number) => number; dir: (v: number) => P; L: number };
function trunk(s: Skel): Trunk {
  const a = mid(s.lShoulder, s.rShoulder), b = mid(s.lHip, s.rHip), hs = len(sub(s.rShoulder, s.lShoulder)) / 2, hh = len(sub(s.rHip, s.lHip)) / 2, ds = unit(sub(s.rShoulder, s.lShoulder)), dh = unit(sub(s.rHip, s.lHip)), ax = sub(b, a);
  return { at: v => add(a, ax, v), half: v => hs + (hh - hs) * Math.min(1, Math.max(0, v)), dir: v => unit(mix(ds, dh, Math.min(1, Math.max(0, v)))), L: len(ax) };
}
/** Moves points with one bone: along it by its length, across it by the given width scale. */
function bone(a: P, b: P, A: P, B: P, width: number): Map2 {
  const u = unit(sub(b, a)), n = perp(u), U = unit(sub(B, A)), N = perp(U), k = len(sub(B, A)) / (len(sub(b, a)) || 1);
  return p => { const d = sub(p, a), t = dot(d, u); return add(add(A, U, t * (t < 0 ? width : k)), N, dot(d, n) * width); };
}
const segDist = (p: P, a: P, b: P) => { const d = sub(b, a), t = Math.min(1, Math.max(0, dot(sub(p, a), d) / (dot(d, d) || 1))); return [len(sub(p, add(a, d, t))), t] as const; };
/** Where every point of a top goes, plus how much it belongs to an arm (used to draw sleeves over the body). */
export function topMap(S: Skel, D: Skel): (p: P) => { p: P; arm: number } {
  const s = trunk(S), d = trunk(D), axis = unit(sub(s.at(1), s.at(0))), wide = d.half(0) / s.half(0), kv = d.L / s.L;
  // Below the hips a long coat hangs straight down instead of following a leaning torso.
  const body = (p: P): [P, number, number] => { const v = dot(sub(p, s.at(0)), axis) / s.L, off = dot(sub(p, s.at(v)), s.dir(v)), u = off / s.half(v), c = v <= 1 ? d.at(v) : add(d.at(1), unit(mix(unit(sub(d.at(1), d.at(0))), [0, 1], Math.min(1, (v - 1) * 1.6))), (v - 1) * s.L * kv); return [add(c, d.dir(v), off * (d.half(v) / s.half(v))), u, v]; };
  const arm = (k: "l" | "r") => { const a = S[k + "Shoulder"], b = S[k + "Elbow"], c = S[k + "Wrist"], A = D[k + "Shoulder"], B = D[k + "Elbow"], C = D[k + "Wrist"]; if (!a || !b || !c || !A || !B || !C) return null; const up = bone(a, b, A, B, wide), lo = bone(b, c, B, C, wide), fore = len(sub(c, b)), n = unit(add(unit(sub(b, a)), unit(sub(c, b)))); return (p: P) => { const [d1] = segDist(p, a, b), [d2] = segDist(p, b, c), t = step(-0.22, 0.22, dot(sub(p, b), n) / (fore || 1)); return [mix(up(p), lo(p), t), Math.min(d1, d2)] as const; }; };
  const arms = { l: arm("l"), r: arm("r") };
  return p => {
    const [q, u, v] = body(p), side = u < 0 ? arms.l : arms.r; if (!side) return { p: q, arm: 0 };
    const [m, dist] = side(p), out = Math.max(0, Math.abs(u) - 1) * s.half(v), w = out <= 0 ? 0 : step(0.3, 0.72, out / (out + dist + s.half(0) * 0.16 * (1 - step(0, 0.4, v)) + 1e-6)) /* widened at the shoulder, where the joint would otherwise tear */; return { p: mix(q, m, w), arm: w };
  };
}
export function bottomMap(S: Skel, D: Skel): (p: P) => { p: P; arm: number } {
  const hipS = mid(S.lHip, S.rHip), dirS = unit(sub(S.rHip, S.lHip)), hipD = mid(D.lHip, D.rHip), dirD = unit(sub(D.rHip, D.lHip)), k = len(sub(D.rHip, D.lHip)) / len(sub(S.rHip, S.lHip)), downD = perp(dirD), downS = perp(dirS), thigh = len(sub(S.lKnee, S.lHip));
  const pelvis = (p: P) => { const d = sub(p, hipS); return add(add(hipD, dirD, dot(d, dirS) * k), downD, dot(d, downS) * k); };
  const leg = (x: "l" | "r"): Map2 => { const a = S[x + "Hip"], b = S[x + "Knee"], c = S[x + "Ankle"], A = D[x + "Hip"], B = D[x + "Knee"], C = D[x + "Ankle"], up = bone(a, b, A, B, k), lo = bone(b, c, B, C, k), n = unit(sub(c, a)), L = len(sub(c, b)); return p => mix(up(p), lo(p), step(-0.25, 0.25, dot(sub(p, b), n) / (L || 1))); };
  const l = leg("l"), r = leg("r");
  return p => { const d = sub(p, hipS), down = dot(d, downS) / thigh, side = dot(d, dirS) / len(sub(S.rHip, S.lHip)), soft = 0.16 * (1 - step(0.3, 0.6, down)) + 0.004, both = mix(l(p), r(p), step(-soft, soft, side)); return { p: mix(pelvis(p), both, step(0.05, 0.6, down)), arm: 0 }; };
}
/** Shift, turn and scale taken from two matching points. */
export function similarity(a: P, b: P, A: P, B: P): Map2 { const d = sub(b, a), D = sub(B, A), n = dot(d, d) || 1, re = dot(d, D) / n, im = (d[0] * D[1] - d[1] * D[0]) / n; return p => { const q = sub(p, a); return [A[0] + q[0] * re - q[1] * im, A[1] + q[0] * im + q[1] * re]; }; }

export type Layer = { id: string; x: number; y: number; s: number; r: number; w: number; l: number; z: number; hidden: boolean; hands: boolean; hair: boolean; arms: boolean; warp: number[] };
const SHORT = new Set(["T-shirt", "Polo shirt", "Inner layer"]);
export const newLayer = (i: Item, z: number): Layer => ({ id: i.id, x: 0, y: 0, s: 1, r: 0, w: 1, l: 1, z, hidden: false, hands: !["wrist", "gloves", "jewellery", "hand"].includes(slotOf(i)), hair: !["head", "eyes"].includes(slotOf(i)), arms: SHORT.has(i.subcategory), warp: [] });
/** Adjustments made by hand, applied after the pose. `unitPx` is the shoulder width in the picture. */
export function manual(L: Layer, c: P, box: { x: number; y: number; w: number; h: number }, unitPx: number): Map2 {
  const a = (L.r * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a), W = L.warp.length === 24 ? L.warp : null;
  return p => {
    let [x, y] = p;
    if (W) { const u = Math.min(1, Math.max(0, (x - box.x) / box.w)) * 2, v = Math.min(1, Math.max(0, (y - box.y) / box.h)) * 3, i = Math.min(1, Math.floor(u)), j = Math.min(2, Math.floor(v)), fu = step(0, 1, u - i), fv = step(0, 1, v - j), g = (m: number, n: number, k: number) => W[(n * 3 + m) * 2 + k], bl = (k: number) => (g(i, j, k) * (1 - fu) + g(i + 1, j, k) * fu) * (1 - fv) + (g(i, j + 1, k) * (1 - fu) + g(i + 1, j + 1, k) * fu) * fv; x += bl(0) * unitPx; y += bl(1) * unitPx; }
    const dx = (x - c[0]) * L.s * L.w, dy = (y - box.y) * L.s * L.l - (c[1] - box.y) * L.s;
    return [c[0] + dx * co - dy * si + L.x * unitPx, c[1] + dx * si + dy * co + L.y * unitPx];
  };
}
export const NEEDS: Record<string, string[]> = { top: ["lShoulder", "rShoulder", "lElbow", "rElbow", "lWrist", "rWrist", "lHip", "rHip"], bottom: ["lHip", "rHip", "lKnee", "rKnee", "lAnkle", "rAnkle"] };
export const kindOf = (i: Item) => { const s = slotOf(i); return ["base", "shirt", "mid", "outer"].includes(s) ? "top" : s === "bottom" ? "bottom" : "rigid"; };
/** First guess for a photographed garment, read from its outline. `row(y)` gives the filled left and right edge at a height, both as fractions. `core` gives only the filled stretch around a point, `top` the upper edge of a column, and `tall` is height over width. */
export function guessAnchors(kind: "top" | "bottom", short: boolean, row: (y: number) => [number, number] | null, more: { core?: (y: number, x: number) => [number, number] | null; top?: (x: number) => number; tall?: number } = {}): Anchors {
  const { core, top, tall = 1 } = more;
  const e = (y: number): [number, number] => row(y) ?? [0.1, 0.9];
  if (kind === "bottom") { const [a, b] = e(0.05), [c, d] = e(0.93), m = (a + b) / 2, q = (b - a) / 2; return { lHip: [m - q * 0.88, 0.05], rHip: [m + q * 0.88, 0.05], lKnee: [(a + c) / 2 + (d - c) * 0.17, short ? 1.05 : 0.49], rKnee: [(b + d) / 2 - (d - c) * 0.17, short ? 1.05 : 0.49], lAnkle: [c + (d - c) * 0.2, short ? 2 : 0.96], rAnkle: [d - (d - c) * 0.2, short ? 2 : 0.96] }; }
  // Sleeves often lie beside the body. The body is the filled stretch around the middle, read left and right of it so an open front does not split it.
  const inner = core ?? e, [w0, w1] = e(0.5), c0 = (w0 + w1) / 2, body = (y: number): [number, number] | null => { const a = inner(y, c0 - 0.1), b = inner(y, c0 + 0.1); return a && b ? [Math.min(a[0], b[0]), Math.max(a[1], b[1])] : null; };
  // Rows where the sleeves still touch the body are too wide and say nothing. If they touch all the way down, only the last bit under the cuffs shows the body.
  const free = (from: number, step: number, n: number) => Array.from({ length: n }, (_, i) => body(from + i * step)).filter((r): r is [number, number] => !!r && r[1] - r[0] > 0.2 && (short || r[1] - r[0] < 0.7)).sort((x, y) => x[1] - x[0] - (y[1] - y[0])), some = free(0.66, 0.02, 17), rows = some.length > 1 ? some : free(0.95, 0.004, 11), hem = rows[rows.length >> 1] ?? [c0 - 0.31, c0 + 0.31];
  const m = (hem[0] + hem[1]) / 2, half = Math.min(0.42, Math.max(0.12, (hem[1] - hem[0]) / 2)), [s0, s1] = e(0.17), sh = Math.max(0.1, Math.min(half * 0.92, ((s1 - s0) / 2) * 0.92)), lS: [number, number] = [m - sh, top ? Math.min(0.24, top(m - sh) + 0.035) : 0.12], rS: [number, number] = [m + sh, top ? Math.min(0.24, top(m + sh) + 0.035) : 0.12], reach = short ? 2.6 : 1;
  // The end of a sleeve is the outline point farthest from the shoulder, beside the body.
  const sleeve = (k: 0 | 1, S: [number, number]): [[number, number], [number, number]] => {
    const o = k ? 1 : -1; let best = 0, W: [number, number] = [m + o * half * 1.5, 0.85]; for (let y = 0.12; y < 0.99; y += 0.01) { const r = row(y); if (!r || (r[k] - m) * o < half * 1.06) continue; if (y > 0.6 && (r[k] - m) * o < half * 1.36) { const b = inner(y, m + o * half * 0.8); if (b && Math.abs(b[k] - r[k]) < 0.015) continue; /* a flared hem, not a cuff */ } const d = Math.hypot(r[k] - S[0], (y - S[1]) * tall); if (d > best) { best = d; W = [r[k], y]; } }
    if (!best) return [[(S[0] + W[0]) / 2, (S[1] + W[1]) / 2], W]; const L = Math.hypot(W[0] - S[0], (W[1] - S[1]) * tall), thick = Math.min(0.09, half * 0.3), end: [number, number] = [W[0] - o * thick * 0.7, W[1] - (0.03 * L) / tall]; if (short) { const w: [number, number] = [S[0] + (end[0] - S[0]) * reach, S[1] + (end[1] - S[1]) * reach]; return [[(S[0] + w[0]) / 2, (S[1] + w[1]) / 2], w]; }
    // Halfway down, the elbow is a sleeve's half width inside the outline, so bent sleeves are followed too.
    const y = (S[1] + end[1]) / 2, r = row(y), x = (S[0] + end[0]) / 2, out = r ? r[k] - o * thick : x; return [[Math.abs(out - x) < 0.14 ? out : x, y], end];
  };
  const [lE, lW] = sleeve(0, lS), [rE, rW] = sleeve(1, rS);
  return { lShoulder: lS, rShoulder: rS, lElbow: lE, rElbow: rE, lWrist: lW, rWrist: rW, lHip: [m - half * 0.88, 0.9], rHip: [m + half * 0.88, 0.9] };
}
