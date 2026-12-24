import { boxOf, POINTS } from "../figure";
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
  const own = item.anchors ?? found; if (own && !(item.sample_key && !item.anchors)) return Object.fromEntries(Object.entries(own).map(([k, v]) => [k, [v[0] * w, v[1] * h] as P]));
  const b = boxOf(item); return Object.fromEntries(Object.entries(POINTS).map(([k, p]) => [k, [((p[0] - b[0]) / b[2]) * w, ((p[1] - b[1]) / b[3]) * h] as P]));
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
    const [m, dist] = side(p), out = Math.max(0, Math.abs(u) - 1) * s.half(v), w = out <= 0 ? 0 : step(0.3, 0.72, out / (out + dist + 1e-6)); return { p: mix(q, m, w), arm: w };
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
/** First guess for a photographed garment, read from its outline. `row(y)` gives the filled left and right edge at a height, both as fractions. */
export function guessAnchors(kind: "top" | "bottom", short: boolean, row: (y: number) => [number, number] | null): Anchors {
  const e = (y: number): [number, number] => row(y) ?? [0.1, 0.9];
  if (kind === "bottom") { const [a, b] = e(0.05), [c, d] = e(0.93), m = (a + b) / 2, q = (b - a) / 2; return { lHip: [m - q * 0.88, 0.05], rHip: [m + q * 0.88, 0.05], lKnee: [(a + c) / 2 + (d - c) * 0.17, short ? 1.05 : 0.49], rKnee: [(b + d) / 2 - (d - c) * 0.17, short ? 1.05 : 0.49], lAnkle: [c + (d - c) * 0.2, short ? 2 : 0.96], rAnkle: [d - (d - c) * 0.2, short ? 2 : 0.96] }; }
  // The hem is the body without sleeves, so its width tells where the torso is.
  const [h0, h1] = e(0.97), m = (h0 + h1) / 2, half = Math.min(0.42, Math.max(0.14, (h1 - h0) / 2)); let lx = 1, ly = 0.6, rx = 0, ry = 0.6;
  for (let y = 0.12; y < 0.95; y += 0.02) { const r = row(y); if (!r) continue; if (r[0] <= lx) { lx = r[0]; ly = y; } if (r[1] >= rx) { rx = r[1]; ry = y; } }
  const sleeves = m - lx > half * 1.12, sh = half * 0.98, lS: [number, number] = [m - sh, 0.12], rS: [number, number] = [m + sh, 0.12], reach = short ? 2.6 : 1;
  const lW: [number, number] = sleeves ? [lS[0] + (lx + 0.04 - lS[0]) * reach, lS[1] + (ly - lS[1]) * reach] : [m - half * 1.5, 0.85], rW: [number, number] = sleeves ? [rS[0] + (rx - 0.04 - rS[0]) * reach, rS[1] + (ry - rS[1]) * reach] : [m + half * 1.5, 0.85];
  return { lShoulder: lS, rShoulder: rS, lElbow: [(lS[0] + lW[0]) / 2, (lS[1] + lW[1]) / 2], rElbow: [(rS[0] + rW[0]) / 2, (rS[1] + rW[1]) / 2], lWrist: lW, rWrist: rW, lHip: [m - half * 0.84, 0.88], rHip: [m + half * 0.84, 0.88] };
}
