import { describe, expect, it } from "vitest";
import { MARKS, POINTS } from "@/lib/figure";
import { bodySkeleton, bottomMap, garmentSkeleton, guessAnchors, manual, newLayer, similarity, topMap, type P, type Pose, type Skel } from "@/lib/fitting/warp";
import { wardrobe } from "./kit";
const S = POINTS as Skel, w = wardrobe(), close = (a: P, b: P, t = 1) => { expect(Math.abs(a[0] - b[0])).toBeLessThan(t); expect(Math.abs(a[1] - b[1])).toBeLessThan(t); };
const moved = (o: Partial<Skel>): Skel => ({ ...S, ...o }) as Skel;
describe("tops", () => {
  it("changes nothing when garment and body agree", () => { const f = topMap(S, S); for (const p of [[500, 400], [320, 700], [380, 850], [500, 1200], [690, 760]] as P[]) close(f(p).p, p); });
  it("follows a raised arm while the torso stays", () => { const D = moved({ lElbow: [180, 330], lWrist: [40, 200] }), f = topMap(S, D); close(f(S.lWrist).p, [40, 200], 6); close(f([500, 600]).p, [500, 600]); expect(f(S.lWrist).arm).toBeGreaterThan(0.9); expect(f([500, 600]).arm).toBe(0); });
  it("bends the sleeve at the elbow", () => { const D = moved({ rWrist: [480, 640] }), f = topMap(S, D); close(f(S.rWrist).p, [480, 640], 6); close(f(S.rElbow).p, S.rElbow, 25); });
  it("tilts with uneven shoulders", () => { const D = moved({ lShoulder: [362, 340], rShoulder: [638, 404] }), f = topMap(S, D); expect(f([400, 372]).p[1]).toBeLessThan(f([600, 372]).p[1] - 30); });
  it("grows with a larger body", () => { const D = Object.fromEntries(Object.entries(S).map(([k, p]) => [k, [p[0] * 2, p[1] * 2]])) as Skel; close(topMap(S, D)([420, 500]).p, [840, 1000], 2); });
  it("hangs a long coat straight down when the body leans", () => { const D = moved({ lShoulder: [262, 372], rShoulder: [538, 372] }), f = topMap(S, D), a = f([500, 1000]).p, b = f([500, 1300]).p; expect(Math.abs(b[0] - a[0])).toBeLessThan(60); });
});
describe("bottoms", () => {
  it("changes nothing when garment and body agree", () => { const f = bottomMap(S, S); for (const p of [[500, 790], [440, 1200], [555, 1600]] as P[]) close(f(p).p, p, 3); });
  it("moves one leg alone", () => { const D = moved({ rKnee: [680, 1180], rAnkle: [760, 1600] }), f = bottomMap(S, D); close(f([550, 1650]).p, [760, 1600], 6); close(f([450, 1650]).p, [450, 1650], 3); });
});
it("reads the joints marked on a sample picture", () => { const t = { ...w.find(i => i.id === "shirt")!, sample_key: "shirt", anchors: null }, s = garmentSkeleton(t, 500, 400), m = MARKS.shirt_front; close(s.lShoulder, [m.lShoulder[0] * 500, m.lShoulder[1] * 400]); expect(s.lShoulder[0]).toBeLessThan(s.rShoulder[0]); expect(s.lWrist[1]).toBeGreaterThan(s.lElbow[1]); });
it("widens and raises detected hip joints", () => { const pose = Object.fromEntries(Object.entries(S).map(([k, p]) => [k, [p[0], p[1], 1]])) as Pose; pose.lHip = [450, 850, 1]; pose.rHip = [550, 850, 1]; const b = bodySkeleton(pose); expect(b.rHip[0] - b.lHip[0]).toBeGreaterThan(190); expect(b.lHip[1]).toBeLessThan(850); });
it("maps two points exactly", () => { const f = similarity([0, 0], [10, 0], [5, 5], [5, 25]); close(f([10, 0]), [5, 25], 0.01); close(f([5, 0]), [5, 15], 0.01); });
it("applies hand adjustments and leaves a fresh layer alone", () => { const L = newLayer(w[0], 1), box = { x: 0, y: 0, w: 100, h: 200 }; close(manual(L, [50, 100], box, 100)([20, 30]), [20, 30], 0.01); close(manual({ ...L, x: 0.5, y: -0.25 }, [50, 100], box, 100)([20, 30]), [70, 5], 0.01); const warp = Array(24).fill(0); warp[0] = 0.1; const f = manual({ ...L, warp }, [50, 100], box, 100); close(f([0, 0]), [10, 0], 0.01); close(f([100, 200]), [100, 200], 0.01); });
it("guesses shoulders, wrists and hem from an outline", () => { const long = guessAnchors("top", false, y => (y < 0.8 ? [0.3 - y * 0.35, 0.7 + y * 0.35] : [0.3, 0.7])); expect(long.lShoulder[0]).toBeCloseTo(0.304, 1); expect(long.lWrist[1]).toBeGreaterThan(0.7); expect(long.rWrist[0]).toBeGreaterThan(0.9); const trousers = guessAnchors("bottom", false, () => [0.1, 0.9]); expect(trousers.lAnkle[0]).toBeLessThan(trousers.rAnkle[0]); });
it("finds the body when the sleeves lie against it down to the cuffs", () => {
  const row = (y: number): [number, number] => (y < 0.95 ? [Math.max(0, 0.2 - y * 0.28), Math.min(1, 0.8 + y * 0.28)] : [0.2, 0.8]), a = guessAnchors("top", false, row, { core: row, top: () => 0.08, tall: 1 });
  expect(a.lHip[0]).toBeGreaterThan(0.18); expect(a.rHip[0]).toBeLessThan(0.82); expect(a.lWrist[0]).toBeLessThan(0.15); expect(a.rWrist[0]).toBeGreaterThan(0.85);
});
