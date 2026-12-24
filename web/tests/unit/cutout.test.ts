import { expect, it } from "vitest";
import { tidy } from "../../src/lib/vision/cutout";
const W = 64, box = (a: Float32Array, x0: number, y0: number, x1: number, y1: number, v: number) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) a[y * W + x] = v; }, at = (a: Float32Array, x: number, y: number) => a[y * W + x];
it("keeps a pair, drops loose scraps and faint patches, closes pinholes", () => {
  const a = new Float32Array(W * W); box(a, 4, 4, 24, 24, 1); box(a, 40, 4, 58, 22, 1); box(a, 12, 12, 13, 13, 0); box(a, 60, 60, 62, 62, 1); box(a, 4, 24, 24, 38, 0.6); const o = tidy(a, W, W);
  expect(at(o, 10, 10)).toBe(1); expect(at(o, 50, 10)).toBe(1); expect(at(o, 12, 12)).toBe(1); expect(at(o, 60, 60)).toBe(0); expect(at(o, 12, 34)).toBe(0);
});
it("a wide gap, such as between arm and body, stays open", () => { const a = new Float32Array(W * W); box(a, 4, 4, 60, 60, 1); box(a, 20, 20, 32, 40, 0); expect(at(tidy(a, W, W), 26, 30)).toBe(0); });
it("a picture that is faint all over is still cut out", () => { const a = new Float32Array(W * W); box(a, 10, 10, 50, 50, 0.7); expect(at(tidy(a, W, W), 30, 30)).toBeGreaterThan(0.8); });
