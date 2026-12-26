import { slotOf, type Item } from "../items";
/** Points set by hand on a garment picture and on a photo of a person. Nothing here recognises anything: it is plain geometry. */
export type P = [number, number];
export type Points = Record<string, P>;
export type Kind = "top" | "bottom" | "shoes" | "flat";
export const kindOf = (i: Pick<Item, "category" | "subcategory">): Kind => { const s = slotOf(i); return ["base", "shirt", "mid", "outer"].includes(s) ? "top" : s === "bottom" ? "bottom" : s === "shoes" ? "shoes" : "flat"; };
/** Left and right are as seen in the picture. */
export const GARMENT: Record<Kind, Record<string, string>> = {
  top: { neckL: "Collar, left", neckR: "Collar, right", neckF: "Front of the neckline", shL: "Shoulder, left", shR: "Shoulder, right", uaL: "Underarm, left", uaR: "Underarm, right", elL: "Outer elbow, left", elR: "Outer elbow, right", coL: "Outer cuff, left", ciL: "Inner cuff, left", coR: "Outer cuff, right", ciR: "Inner cuff, right", hemL: "Hem, left", hemF: "Hem, middle", hemR: "Hem, right" },
  bottom: { waistL: "Waist, left", waistR: "Waist, right", crotch: "Crotch", koL: "Outer knee, left", kiL: "Inner knee, left", kiR: "Inner knee, right", koR: "Outer knee, right", hoL: "Outer hem, left", hiL: "Inner hem, left", hiR: "Inner hem, right", hoR: "Outer hem, right" },
  shoes: { heelL: "Heel, left shoe", toeL: "Toe, left shoe", outL: "Outer side, left shoe", inL: "Inner side, left shoe", heelR: "Heel, right shoe", toeR: "Toe, right shoe", inR: "Inner side, right shoe", outR: "Outer side, right shoe" },
  flat: { a: "Top left", b: "Top right", c: "Bottom right", d: "Bottom left" },
};
export const PERSON: Record<string, string> = { crown: "Top of the head", earL: "Ear, left", earR: "Ear, right", chin: "Chin", neckL: "Neck, left", neckR: "Neck, right", shL: "Shoulder, left", shR: "Shoulder, right", elL: "Elbow, left", elR: "Elbow, right", wrL: "Wrist, left", wrR: "Wrist, right", waistL: "Waist, left", waistR: "Waist, right", crotch: "Crotch", knL: "Knee, left", knR: "Knee, right", anL: "Ankle, left", anR: "Ankle, right", toeL: "Toes, left", toeR: "Toes, right" };
export const add = (a: P, b: P, k = 1): P => [a[0] + b[0] * k, a[1] + b[1] * k], sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]], mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], len = (a: P) => Math.hypot(a[0], a[1]), dist = (a: P, b: P) => len(sub(a, b)), unit = (a: P): P => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; }, dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1];
/** The point at a distance along a bent line, and the direction there. */
function along(line: P[], d: number): { at: P; dir: P } { let left = d; for (let i = 1; i < line.length; i++) { const l = dist(line[i - 1], line[i]), dir = unit(sub(line[i], line[i - 1])); if (left <= l || i === line.length - 1) return { at: add(line[i - 1], dir, left), dir }; left -= l; } return { at: line[0], dir: [0, 1] }; }
/** The inner side of the sleeve opposite the outer elbow. It lies on the line from the underarm to the cuff, so nobody has to set it. */
export const innerElbow = (S: Points, s: string): P => { const a = S["ua" + s], d = sub(S["ci" + s], a), t = Math.min(0.85, Math.max(0.15, dot(sub(S["el" + s], a), d) / (dot(d, d) || 1))); return add(a, d, t); };
const EASE: Record<string, number> = { slim: 1.02, regular: 1.08, relaxed: 1.12, oversized: 1.16, baggy: 1.16 };
/**
 * Where the points of a garment go on a person, before anyone adjusts them. The garment keeps its own proportions:
 * one scale for width and length, so a wide leg stays wide and a short body stays short. Only the direction of arms and legs follows the person.
 */
export function place(item: Pick<Item, "category" | "subcategory" | "fit">, S: Points, B: Points): Points {
  const kind = kindOf(item), ease = EASE[item.fit] ?? 1.08, D: Points = {};
  if (kind === "top") {
    const k = (dist(B.shL, B.shR) * ease) / dist(S.shL, S.shR), nS = mix(S.neckL, S.neckR, 0.5), tilt = Math.atan2(B.shR[1] - B.shL[1], B.shR[0] - B.shL[0]) - Math.atan2(S.shR[1] - S.shL[1], S.shR[0] - S.shL[0]), cS = mix(S.shL, S.shR, 0.5), cB = mix(B.shL, B.shR, 0.5), co = Math.cos(tilt) * k, si = Math.sin(tilt) * k;
    // Shoulders sit on the shoulders. The collar moves sideways on its own, because it has to go around the neck.
    const map = (p: P): P => { const d = sub(p, cS); return [cB[0] + d[0] * co - d[1] * si, cB[1] + d[0] * si + d[1] * co - dist(B.shL, B.shR) * 0.02]; }, shift = mix(B.neckL, B.neckR, 0.5)[0] - map(nS)[0];
    for (const n of ["neckL", "neckR", "neckF", "shL", "shR", "uaL", "uaR", "hemL", "hemF", "hemR"]) { const q = map(S[n]); D[n] = [q[0] + (n.startsWith("neck") ? shift : 0), q[1]]; }
    D.hemF = add(D.hemF, [0, 1], dist(D.hemL, D.hemR) * 0.02); // seen from slightly above
    for (const s of ["L", "R"]) {
      const o = s === "L" ? -1 : 1, root = mix(S["sh" + s], S["ua" + s], 0.5), cuff = mix(S["co" + s], S["ci" + s], 0.5), ax = unit(sub(cuff, root)), start = mix(D["sh" + s], D["ua" + s], 0.5), arm = [start, B["el" + s], B["wr" + s], add(B["wr" + s], sub(B["wr" + s], B["el" + s]))];
      // The sleeve is centred on the arm, whichever way it lay in the picture. One longer than the arm bunches at the wrist.
      const run = dot(sub(cuff, root), ax) * k, fit = Math.min(1, ((dist(start, B["el" + s]) + dist(B["el" + s], B["wr" + s])) * 1.06) / Math.max(1, run));
      for (const [o1, i1] of [["el", "ei"], ["co", "ci"]]) { const a = S[o1 + s], b = S[i1 + s] ?? innerElbow(S, s), m = mix(a, b, 0.5), h = (dist(a, b) * k) / 2, g = along(arm, Math.max(0, dot(sub(m, root), ax)) * k * fit), n: P = [g.dir[1], -g.dir[0]]; D[o1 + s] = add(g.at, n, h * o); D[i1 + s] = add(g.at, n, -h * o); }
    }
  } else if (kind === "bottom") {
    const k = (dist(B.waistL, B.waistR) * Math.min(ease, 1.06)) / dist(S.waistL, S.waistR), wS = mix(S.waistL, S.waistR, 0.5), rise = dist(wS, S.crotch) * k, c = add(B.crotch, [0, 1], dist(B.waistL, B.waistR) * 0.05), dirW = unit(sub(B.waistR, B.waistL)), w = add(c, [0, -1], rise), half = (dist(S.waistL, S.waistR) * k) / 2;
    D.crotch = c; D.waistL = add(w, dirW, -half); D.waistR = add(w, dirW, half);
    for (const s of ["L", "R"]) {
      const o = s === "L" ? -1 : 1, long = Math.abs(mix(S["ho" + s], S["hi" + s], 0.5)[1] - S.crotch[1]) * k, hip = mix(c, D["waist" + s], 0.42), leg = [[hip[0], c[1]] as P, B["kn" + s], B["an" + s], add(B["an" + s], [0, 1], 400)], floor = B["an" + s][1] + Math.max(0, B["toe" + s][1] - B["an" + s][1]) * 0.42;
      // Trousers longer than the leg rest on the shoe instead of running through the floor.
      const total = Math.min(long, dist(leg[0], leg[1]) + dist(leg[1], leg[2]) + (floor - B["an" + s][1])), full = Math.max(1, mix(S["ho" + s], S["hi" + s], 0.5)[1] - S.crotch[1]);
      for (const [o1, i1] of [["ko", "ki"], ["ho", "hi"]]) { const m = mix(S[o1 + s], S[i1 + s], 0.5), h = (dist(S[o1 + s], S[i1 + s]) * k) / 2, g = along(leg, (total * (m[1] - S.crotch[1])) / full), n: P = [g.dir[1], -g.dir[0]]; D[o1 + s] = add(g.at, n, h * o); D[i1 + s] = add(g.at, n, -h * o); }
    }
  } else if (kind === "shoes") {
    for (const s of ["L", "R"]) { const o = s === "L" ? -1 : 1, a = B["an" + s], t = B["toe" + s], l = dist(a, t), d = unit(sub(t, a)), n: P = [d[1], -d[0]], heel = add(a, d, l * 0.05), wide = l * 0.3, m = add(a, d, l * 0.62); D["heel" + s] = heel; D["toe" + s] = t; D["out" + s] = add(m, n, wide * o); D["in" + s] = add(m, n, -wide * o); }
  } else {
    const slot = slotOf(item), r = Math.max(0.05, dist(S.a, S.d) / dist(S.a, S.b)), box = (x: number, y: number, w: number) => { const h = w * r; D.a = [x - w / 2, y]; D.b = [x + w / 2, y]; D.c = [x + w / 2, y + h]; D.d = [x - w / 2, y + h]; }, head = dist(B.earL, B.earR), cx = (B.earL[0] + B.earR[0]) / 2, sw = dist(B.shL, B.shR), n = mix(B.neckL, B.neckR, 0.5);
    if (slot === "head") box(cx, B.crown[1] - head * 0.12, head * 1.12); else if (slot === "eyes") box(cx, B.crown[1] + (B.chin[1] - B.crown[1]) * 0.33, head * 0.95); else if (slot === "wrist" || slot === "gloves") box(B.wrR[0], B.wrR[1] - head * 0.25, head * 0.36); else if (slot === "waist") { const w = dist(B.waistL, B.waistR) * 1.02; box((B.waistL[0] + B.waistR[0]) / 2, B.waistL[1], w); } else if (slot === "neck" || slot === "jewellery") box(n[0], n[1] - head * 0.1, sw * 0.42); else box(B.wrL[0], B.wrL[1], sw * 0.75);
  }
  return D;
}
/** A starting guess for the points on a garment picture, read from its outline. `row` gives the filled left and right edge at a height, all as fractions of the filled box. */
export function guessPoints(kind: Kind, short: boolean, row: (y: number) => P | null): Points {
  const e = (y: number): P => row(y) ?? [0.05, 0.95], m = (a: P) => (a[0] + a[1]) / 2;
  if (kind === "flat") return { a: [0, 0], b: [1, 0], c: [1, 1], d: [0, 1] };
  if (kind === "shoes") return { heelL: [0.24, 0], toeL: [0.24, 1], outL: [0, 0.6], inL: [0.48, 0.6], heelR: [0.76, 0], toeR: [0.76, 1], inR: [0.52, 0.6], outR: [1, 0.6] };
  if (kind === "bottom") { const [a, b] = e(0.02), [c, d] = e(0.97), [f, g] = e(0.62), x = (a + b) / 2; return { waistL: [a, 0.01], waistR: [b, 0.01], crotch: [x, short ? 0.62 : 0.28], koL: [f, 0.62], kiL: [x - 0.02, 0.62], kiR: [x + 0.02, 0.62], koR: [g, 0.62], hoL: [c, 0.99], hiL: [x - 0.04, 0.99], hiR: [x + 0.04, 0.99], hoR: [d, 0.99] }; }
  const t = e(0.02), x = m(t), low = e(0.98), h = Math.min(0.3, (low[1] - low[0]) / 2), s = e(0.13), cy = short ? 0.42 : 0.9, c = e(cy), el = e(short ? 0.28 : 0.52);
  return { neckL: [x - 0.11, 0.02], neckR: [x + 0.11, 0.02], neckF: [x, 0.11], shL: [s[0], 0.13], shR: [s[1], 0.13], uaL: [x - h, 0.36], uaR: [x + h, 0.36], elL: [el[0], short ? 0.28 : 0.52], elR: [el[1], short ? 0.28 : 0.52], coL: [c[0], cy], ciL: [c[0] + 0.13, cy + 0.03], coR: [c[1], cy], ciR: [c[1] - 0.13, cy + 0.03], hemL: [x - h, 0.99], hemF: [x, 0.995], hemR: [x + h, 0.99] };
}
