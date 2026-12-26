import { add, dist, innerElbow, mix, sub, type Kind, type P, type Points } from "./points";
export type Map2 = (p: P) => P;
/** Solves a small set of linear equations. Returns null when they have no single answer. */
function solve(A: number[][], B: number[][]): number[][] | null {
  const n = A.length, M = A.map((r, i) => [...r, ...B[i]]);
  for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-9) return null; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k < M[r].length; k++) M[r][k] -= f * M[c][k]; } }
  return M.map((r, i) => r.slice(n).map(v => v / r[i]));
}
/** Thin plate spline: a smooth bend that takes every point exactly to its partner. `stiff` keeps cloth from rippling between points. */
export function bend(from: P[], to: P[], stiff = 0): Map2 {
  const n = from.length, U = (r2: number) => (r2 < 1e-9 ? 0 : r2 * Math.log(r2)), s = Math.max(1e-6, ...from.map(p => Math.hypot(p[0] - from[0][0], p[1] - from[0][1]))), F = from.map(p => [p[0] / s, p[1] / s] as P);
  const A = [...F.map((p, i) => [...F.map((q, j) => (i === j ? stiff : U((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2))), 1, p[0], p[1]]), [...F.map(() => 1), 0, 0, 0], [...F.map(p => p[0]), 0, 0, 0], [...F.map(p => p[1]), 0, 0, 0]], w = solve(A, [...to.map(p => [...p]), [0, 0], [0, 0], [0, 0]]);
  if (!w) { const d = sub(to[0], from[0]); return p => add(p, d); }
  return p => { const x = p[0] / s, y = p[1] / s, o: P = [0, 0]; for (const k of [0, 1] as const) { o[k] = w[n][k] + w[n + 1][k] * x + w[n + 2][k] * y; for (let i = 0; i < n; i++) o[k] += w[i][k] * U((x - F[i][0]) ** 2 + (y - F[i][1]) ** 2); } return o; };
}
/** Perspective: takes four corners to four corners, the way a flat thing looks when it is turned. */
export function perspective(from: P[], to: P[]): Map2 {
  const A: number[][] = [], B: number[][] = []; from.forEach(([x, y], i) => { const [u, v] = to[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]); B.push([u], [v]); }); const h = solve(A, B)?.map(r => r[0]); if (!h) return bend(from, to);
  return ([x, y]) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
}
/** One piece of a garment picture that bends on its own. `cut` is the outline to take from the picture, or everything outside `less`. */
/** A hem is a ring around a leg and is seen from above, so its middle hangs lower than its sides. */
const droop = (a: P, b: P): P => add(mix(a, b, 0.5), [0, 1], dist(a, b) * 0.075);
export type Part = { id: string; arm: boolean; cut?: P[]; less?: P[][]; map: Map2; /** Matching points on the picture and the photo, in rows of `n`, when the piece is a tube and not a sheet. */ grid?: { from: P[]; to: P[]; n: number } };
/** A place on the garment pushed by hand, as far as `r` around it. */
export type Push = { at: P; by: P; r: number };
export const pushed = (list: Push[]): Map2 => p => list.reduce<P>((q, e) => { const w = Math.exp(-((q[0] - e.at[0]) ** 2 + (q[1] - e.at[1]) ** 2) / (e.r * e.r)); return add(q, e.by, w); }, p);
/** A smooth line through three points, which also goes on past its ends. */
const curve = (a: P, b: P, c: P, at: number) => (v: number): P => { if (v < 0) return add(a, sub(b, a), v / at); if (v > 1) return add(c, sub(c, b), (v - 1) / (1 - at)); const A = ((v - at) * (v - 1)) / at, B = (v * (v - 1)) / (at * (at - 1)), C = (v * (v - at)) / (1 - at); return [A * a[0] + B * b[0] + C * c[0], A * a[1] + B * b[1] + C * c[1]]; };
/** A sleeve as a tube: rows from the armhole to the cuff, each going from the outside to the inside. Such rows cannot fold over each other. */
export function tube(S: Points, D: Points, s: "L" | "R"): NonNullable<Part["grid"]> {
  const iS = innerElbow(S, s), iD = D["ei" + s] ?? innerElbow(D, s), at = Math.min(0.75, Math.max(0.25, dist(mix(S["sh" + s], S["ua" + s], 0.5), mix(S["el" + s], iS, 0.5)) / (dist(mix(S["sh" + s], S["ua" + s], 0.5), mix(S["el" + s], iS, 0.5)) + dist(mix(S["el" + s], iS, 0.5), mix(S["co" + s], S["ci" + s], 0.5)) || 1)));
  const oS = curve(S["sh" + s], S["el" + s], S["co" + s], at), nS = curve(S["ua" + s], iS, S["ci" + s], at), oD = curve(D["sh" + s], D["el" + s], D["co" + s], at), nD = curve(D["ua" + s], iD, D["ci" + s], at), from: P[] = [], to: P[] = [], NU = 10, NV = 18;
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const v = -0.06 + (1.15 * j) / NV, u = -0.5 + (1.6 * i) / NU; from.push(mix(oS(v), nS(v), u)); to.push(mix(oD(v), nD(v), u)); }
  return { from, to, n: NU + 1 };
}
/** Splits a garment at its seams, so that an arm or a leg can turn without pulling the rest along. All points in pixels. */
export function parts(kind: Kind, S: Points, D: Points, W: number, H: number, single = false): Part[] {
  const mk = (id: string, names: string[], arm = false, more: Partial<Part> = {}, plus: [P, P][] = []): Part => { return { id, arm, ...more, map: bend([...names.map(n => S[n]), ...plus.map(p => p[0])], [...names.map(n => D[n]), ...plus.map(p => p[1])]) }; };
  if (kind === "top") {
    /** Everything outside the armhole and the line from the underarm to the cuff. `e` lets the body reach a little under the sleeve at the armhole. */
    const sleeve = (s: "L" | "R", e: number): P[] => { const o = s === "L" ? -1 : 1, far = o < 0 ? -W : 2 * W, m = (p: P, k: number): P => [p[0] + o * e * k, p[1]], sh = m(S["sh" + s], 0.15), ua = m(S["ua" + s], 0.15), hem = S["hem" + s], ei = innerElbow(S, s), up = sub(sh, ua);
      // Where a gap shows between sleeve and body, the line runs through the gap, so no scrap of the sleeve stays with the body.
      const clear = (p: P, k: number): P => { const x = ua[0] + ((hem[0] - ua[0]) * (p[1] - ua[1])) / Math.max(1, hem[1] - ua[1]), g = (p[0] - x) * o; return g > 0 ? [p[0] - o * g * k, p[1]] : p; }, ci = clear(S["ci" + s], 0.4), dn = sub(ci, ua); return [add(sh, up, 0.6), sh, m(mix(sh, ua, 0.5), 1), ua, clear(mix(ua, ei, 0.5), 0.6), clear(ei, 0.5), ci, add(ci, dn, 0.6), [far, 3 * H], [far, -2 * H]]; };
    const e = W * 0.03, seam = (s: string) => [0.33, 0.67].map(t => [mix(S["sh" + s], S["ua" + s], t), mix(D["sh" + s], D["ua" + s], t)] as [P, P]), arm = (s: "L" | "R") => mk("sleeve" + s, ["sh" + s, "ua" + s, "co" + s, "ci" + s], true, { cut: sleeve(s, 0), grid: tube(S, D, s) });
    return [mk("body", ["neckL", "neckR", "neckF", "shL", "shR", "uaL", "uaR", "hemL", "hemF", "hemR"], false, { less: [sleeve("L", e), sleeve("R", e)] }, [...seam("L"), ...seam("R")]), arm("L"), arm("R")];
  }
  if (kind === "bottom") {
    const wS = mix(S.waistL, S.waistR, 0.5), wD = mix(D.waistL, D.waistR, 0.5), leg = (s: "L" | "R") => { const o = s === "L" ? -1 : 1, far = o < 0 ? -W : 2 * W, e = -o * W * 0.006, gap = (n: string): P => [mix(S[n + "L"], S[n + "R"], 0.5)[0] + e, S[n + "L"][1]], end = gap("hi"); return mk("leg" + s, ["waist" + s, "crotch", "ko" + s, "ki" + s, "ho" + s, "hi" + s], false, { cut: [[wS[0] + e, -2 * H], [wS[0] + e, wS[1]], [S.crotch[0] + e, S.crotch[1]], gap("ki"), end, [end[0], 3 * H], [far, 3 * H], [far, -2 * H]] }, [[wS, wD], [mix(S["ho" + s], S["hi" + s], 0.5), droop(D["ho" + s], D["hi" + s])]]); };
    return [leg("L"), leg("R")];
  }
  if (kind === "shoes") { const mid = (S.inL[0] + (S.inR?.[0] ?? W)) / 2, one = (s: "L" | "R"): Part => { const t = single ? "L" : s; return { id: "shoe" + s, arm: false, cut: single ? undefined : s === "L" ? [[-W, -H], [mid, -H], [mid, 2 * H], [-W, 2 * H]] : [[mid, -H], [2 * W, -H], [2 * W, 2 * H], [mid, 2 * H]], map: perspective([S["heel" + t], S["out" + t], S["toe" + t], S["in" + t]], [D["heel" + s], D["out" + s], D["toe" + s], D["in" + s]]) }; }; return [one("L"), one("R")]; }
  return [{ id: "all", arm: false, map: perspective([S.a, S.b, S.c, S.d], [D.a, D.b, D.c, D.d]) }];
}
