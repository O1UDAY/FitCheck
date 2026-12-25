import { describe, expect, it } from "vitest";
import { flatSkeleton, sideOf } from "@/lib/vision/lay";
import { clearCollar, hemLine } from "@/lib/vision/person";
import type { P, Pose, Skel } from "@/lib/fitting/warp";
const len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
describe("laying a worn top out straight", () => {
  it("levels the shoulders, hangs both sleeves the same and keeps the lengths", () => {
    const S: Skel = { lShoulder: [100, 110], rShoulder: [220, 100], lElbow: [50, 180], rElbow: [280, 170], lWrist: [110, 240], rWrist: [215, 235], lHip: [120, 300], rHip: [205, 296] }, D = flatSkeleton(S);
    expect(D.lShoulder[1]).toBeCloseTo(D.rShoulder[1]); expect(D.lHip[1]).toBeCloseTo(D.rHip[1]); expect(len(D.lShoulder, D.rShoulder)).toBeCloseTo(len(S.lShoulder, S.rShoulder)); expect(len(D.lShoulder, D.lElbow)).toBeCloseTo(len(D.rShoulder, D.rElbow)); expect(D.lWrist[0]).toBeLessThan(D.lElbow[0]); expect(D.rWrist[0]).toBeGreaterThan(D.rElbow[0]);
  });
  it("follows the side of the body and does not jump onto a sleeve beside it", () => {
    // The body is 40 wide on each side. A sleeve touches it between rows 20 and 60.
    const full = (x: number, y: number) => y >= 0 && y <= 100 && (Math.abs(x - 100) <= 40 || (y >= 20 && y <= 60 && x < 100 && x > 30)), l = sideOf(full, 100, -1, 10, 100, 100), r = sideOf(full, 100, 1, 10, 100, 100); for (const y of [15, 40, 80, 95]) { expect(l[y]).toBeCloseTo(60, 0); expect(r[y]).toBeCloseTo(140, 0); }
  });
});
const W = 120, H = 160, pose = { lShoulder: [30, 30, 1], rShoulder: [90, 30, 1], lHip: [38, 130, 1], rHip: [82, 130, 1] } as unknown as Pose;
const paint = (f: (x: number, y: number) => [number, number, number] | null) => { const d = new Uint8ClampedArray(W * H * 4), m = new Uint8ClampedArray(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = f(x, y); if (!c) continue; m[y * W + x] = 255; d.set([...c, 255], (y * W + x) * 4); } return { d, m }; };
describe("cutting along the real edges", () => {
  it("follows a curved hem", () => { const at = (x: number) => 130 + 6 * Math.sin((x / W) * Math.PI), { d, m } = paint((x, y) => (y < at(x) ? [90, 50, 30] : [230, 225, 205])), line = hemLine(d, i => m[i] > 0, 132, 10, 110, W, H); for (const x of [20, 60, 100]) expect(Math.abs(line[x] - at(x))).toBeLessThan(2.5); });
  it("takes the shirt out of an open collar, and keeps the zip and a badge", () => {
    const open = (y: number) => (y < 60 ? 14 - (y - 20) * 0.35 : 0), zip = (x: number, y: number) => y >= 60 && y < 75 && x === 60, badge = (x: number, y: number) => x >= 74 && x < 82 && y >= 60 && y < 68, { d, m } = paint((x, y) => (y < 20 || x < 15 || x > 105 ? null : Math.abs(x - 60) < open(y) || zip(x, y) || badge(x, y) ? [240, 240, 240] : [30, 54, 50])); expect(clearCollar(d, m, pose, W, H)).toBeGreaterThan(200);
    expect(m[30 * W + 60]).toBe(0); expect(m[70 * W + 60]).toBe(255); expect(m[64 * W + 78]).toBe(255); expect(m[30 * W + 30]).toBe(255); expect(m[100 * W + 60]).toBe(255);
  });
  it("leaves a closed crew neck alone", () => { const { d, m } = paint((x, y) => (y < 20 || x < 15 || x > 105 ? null : [30, 54, 50])), all = m.reduce((a, b) => a + b, 0); clearCollar(d, m, pose, W, H); expect(m.reduce((a, b) => a + b, 0)).toBe(all); });
});
