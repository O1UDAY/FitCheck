import { describe, expect, it } from "vitest";
import { adjust, into, outOf } from "@/lib/studio/adjust";
import { similar } from "@/lib/studio/cut";
import { DEFAULTS, type Place } from "@/lib/studio/draw";
import { MAN_POINTS } from "@/lib/studio/man";
import { dist, GARMENT, guessPoints, kindOf, mix, PERSON, place, type P, type Points } from "@/lib/studio/points";
import { parts, pushed, tube } from "@/lib/studio/warp";
import { fromOutline } from "@/lib/studio/outline";
import { inOrder } from "@/lib/studio/wear";
import { item } from "./kit";
const px = (p: Points, w: number, h: number): Points => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [v[0] * w, v[1] * h] as P]));
const box = () => [0, 1] as P, top = px(guessPoints("top", false, box), 1000, 1000), jeans = px(guessPoints("bottom", false, box), 600, 1000), near = (a: P, b: P, d = 1.5) => expect(dist(a, b)).toBeLessThan(d);
describe("garments on a photo, by geometry alone", () => {
  it("gives every kind of piece its own points, and the guess fills all of them", () => {
    for (const [c, s, k] of [["tops", "Hoodie", "top"], ["bottoms", "Baggy jeans", "bottom"], ["footwear", "Sneakers", "shoes"], ["accessories", "Cap", "flat"]] as const) { expect(kindOf({ category: c, subcategory: s })).toBe(k); expect(Object.keys(guessPoints(k, false, box)).sort()).toEqual(Object.keys(GARMENT[k]).sort()); }
    expect(Object.keys(MAN_POINTS).sort()).toEqual(Object.keys(PERSON).sort());
  });
  it("keeps the proportions of trousers, so a wide leg stays wide", () => {
    const wide: Points = { ...jeans, hoL: [0, 990] as P, hiL: [280, 990] as P, hiR: [320, 990] as P, hoR: [600, 990] as P }, slim: Points = { ...jeans, hoL: [150, 990] as P, hiL: [260, 990] as P, hiR: [340, 990] as P, hoR: [450, 990] as P }, i = item({ category: "bottoms", subcategory: "Jeans" });
    const a = place(i, wide, MAN_POINTS), b = place(i, slim, MAN_POINTS), k = dist(a.waistL, a.waistR) / dist(wide.waistL, wide.waistR); expect(dist(a.hoL, a.hiL) / k).toBeCloseTo(280, 0); expect(dist(b.hoL, b.hiL) / k).toBeCloseTo(110, 0);
  });
  it("puts shoulders on shoulders and turns sleeves along the arms", () => {
    const d = place(item({ subcategory: "Sweater" }), top, MAN_POINTS); near(mix(d.shL, d.shR, 0.5), mix(MAN_POINTS.shL, MAN_POINTS.shR, 0.5), 25);
    for (const s of ["L", "R"]) { const c = mix(d["co" + s], d["ci" + s], 0.5), w = MAN_POINTS["wr" + s]; expect(Math.abs(c[0] - w[0])).toBeLessThan(60); expect(c[1]).toBeGreaterThan(MAN_POINTS["el" + s][1]); }
  });
  it("bends each part so its points land exactly where they were put", () => {
    for (const [k, S, sub, cat] of [["top", top, "Sweater", "tops"], ["bottom", jeans, "Jeans", "bottoms"]] as const) { const D = place(item({ category: cat, subcategory: sub }), S, MAN_POINTS); for (const t of parts(k, S, D, 1000, 1000).filter(t => !t.arm)) if (k === "top") for (const n of ["shL", "shR", "hemL", "hemR"]) near(t.map(S[n]), D[n], 3); }
    const S = px(guessPoints("shoes", false, box), 500, 500), D = place(item({ category: "footwear", subcategory: "Sneakers" }), S, MAN_POINTS), [l, r] = parts("shoes", S, D, 500, 500); near(l.map(S.toeL), D.toeL); near(r.map(S.heelR), D.heelR);
  });
  it("never folds a sleeve over itself", () => {
    const D = place(item({ subcategory: "Sweater" }), top, MAN_POINTS); for (const s of ["L", "R"] as const) { const g = tube(top, D, s), area = (l: P[], a: number, b: number, c: number) => (l[b][0] - l[a][0]) * (l[c][1] - l[a][1]) - (l[c][0] - l[a][0]) * (l[b][1] - l[a][1]), signs = new Set<number>(); for (let i = 0; i + g.n < g.to.length; i++) if (i % g.n !== g.n - 1) signs.add(Math.sign(area(g.to, i, i + 1, i + g.n)) * Math.sign(area(g.from, i, i + 1, i + g.n))); expect([...signs]).toEqual([1]); }
  });
  it("moves, sizes and turns a placed piece, and back again", () => {
    const f = { w: 1000, h: 1500 }, p: Place = { ...DEFAULTS, to: { a: [0.2, 0.2], b: [0.6, 0.2], c: [0.6, 0.5], d: [0.2, 0.5] } }, big = adjust(p, f, { size: 2 }); expect(big.to.a).toEqual([0, 0.2]); expect(big.to.c[1]).toBeCloseTo(0.8); expect(adjust(p, f, { long: 1.5 }).to.c[0]).toBeCloseTo(0.6);
    const back = adjust(adjust(p, f, { dx: 0.1, dy: 0.05 }), f, { dx: -0.1, dy: -0.05 }); near(back.to.c, p.to.c, 1e-9); const t = adjust(p, f, { turn: 90 }), l = (q: P, r: P) => Math.hypot((q[0] - r[0]) * f.w, (q[1] - r[1]) * f.h); expect(l(t.to.a, t.to.b)).toBeCloseTo(l(p.to.a, p.to.b)); near(outOf(into(p.to, [0.1, 0.1, 0.7, 0.6]), [0.1, 0.1, 0.7, 0.6]).b, p.to.b, 1e-9);
  });
  it("pushes cloth near the finger and leaves the rest alone", () => { const f = pushed([{ at: [100, 100], by: [20, 0], r: 30 }]); expect(f([100, 100])[0]).toBeCloseTo(120); near(f([400, 400]), [400, 400], 0.01); });
  it("clears only the plain area that was pressed", () => { const w = 40, d = new Uint8ClampedArray(w * w * 4).fill(255); for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) d.set([90, 40, 40, 255], (y * w + x) * 4); d.set([255, 255, 255, 255], (20 * w + 20) * 4); const hit = similar(d, w, w, [[1, 1]], 20); expect(hit[0]).toBe(1); expect(hit[15 * w + 15]).toBe(0); expect(hit[20 * w + 20]).toBe(0); });
  it("layers from shoes to coat", () => { const l = [["tops", "Coat"], ["bottoms", "Jeans"], ["tops", "Shirt"], ["footwear", "Sneakers"], ["tops", "T-shirt"], ["tops", "Sweater"]].map(([category, subcategory]) => item({ category: category as "tops", subcategory })); expect(inOrder(l).map(i => i.subcategory)).toEqual(["Sneakers", "Jeans", "T-shirt", "Shirt", "Sweater", "Coat"]); });
});
describe("starting points read from an outline", () => {
  /** Draws filled polygons on a grid, the way a cutout looks. */
  const draw = (w: number, h: number, polys: P[][]) => { const on = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (polys.some(q => q.reduce((c, a, i) => { const b = q[(i + 1) % q.length]; return (a[1] > y + 0.5) !== (b[1] > y + 0.5) && x + 0.5 < ((b[0] - a[0]) * (y + 0.5 - a[1])) / (b[1] - a[1]) + a[0] ? !c : c; }, false))) on[y * w + x] = 1; return { w, h, on }; };
  const flip = (q: P[], w: number) => q.map(p => [w - p[0], p[1]] as P), close = (p: P, x: number, y: number, d = 0.05) => expect(Math.hypot(p[0] - x, p[1] - y), `${p} is not near ${x},${y}`).toBeLessThan(d);
  it("finds the arms of a long-sleeved top that hangs open", () => { const s: P[] = [[70, 20], [0, 180], [22, 190], [72, 80]], g = fromOutline("top", draw(200, 200, [[[80, 0], [120, 0], [132, 20], [130, 170], [70, 170], [68, 20]], s, flip(s, 200)]))!; close(g.uaL, 0.35, 0.4); close(g.uaR, 0.65, 0.4); close(g.coL, 0, 0.9); close(g.ciL, 0.11, 0.95); close(g.coR, 1, 0.9); close(g.hemL, 0.35, 0.84); close(g.hemF, 0.5, 0.85); });
  it("still gives points when the sleeves lie on the body", () => { const g = fromOutline("top", draw(200, 200, [[[75, 0], [125, 0], [170, 25], [199, 190], [1, 190], [30, 25]]]))!; expect(Object.keys(g).sort()).toEqual(Object.keys(GARMENT.top).sort()); expect(g.uaL[0]).toBeLessThan(0.4); expect(g.coL[1]).toBeGreaterThan(0.7); });
  it("finds the crotch and both hems of trousers", () => { const g = fromOutline("bottom", draw(120, 200, [[[20, 0], [100, 0], [118, 200], [66, 200], [61, 60], [59, 60], [54, 200], [2, 200]]]))!; close(g.crotch, 0.5, 0.32); close(g.hiL, 0.45, 0.99); close(g.hoR, 0.98, 0.99); });
  it("says so when it cannot read the shape", () => { expect(fromOutline("bottom", draw(100, 100, [[[0, 0], [99, 0], [99, 99], [0, 99]]]))).toBeNull(); expect(fromOutline("shoes", draw(50, 50, []))).toBeNull(); expect(fromOutline("top", draw(50, 50, []))).toBeNull(); });
});
