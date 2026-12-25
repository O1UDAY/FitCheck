import { expect, test } from "vitest";
import { canPress, press, trimEdge } from "@/lib/vision/press";
const W = 300, H = 300;
/** A grey square of cloth with whatever `shade` adds, on nothing. */
const cloth = (shade: (x: number, y: number) => number, base = 130) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 30; y < 270; y++) for (let x = 30; x < 270; x++) { const i = (y * W + x) * 4, v = base + shade(x, y); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } return d; };
const at = (d: Uint8ClampedArray, x: number, y: number) => d[(y * W + x) * 4], swing = (d: Uint8ClampedArray) => { const v = Array.from({ length: 120 }, (_, k) => at(d, 90 + k, 150)); return Math.max(...v) - Math.min(...v); };
test("soft creases go", () => { const f = (x: number) => 16 * Math.sin(x / 4.5); expect(swing(press(cloth(f), W, H))).toBeLessThan(swing(cloth(f)) * 0.55); });
test("knit and stitching stay", () => { const f = (x: number) => (x % 2 ? 9 : -9); expect(swing(press(cloth(f), W, H))).toBeGreaterThan(15); });
test("a print keeps its colour and gets no halo", () => { const mark = (x: number, y: number) => (Math.abs(x - 150) < 16 && Math.abs(y - 150) < 16 ? 110 : 0), d = press(cloth(mark), W, H); expect(at(d, 150, 150)).toBeGreaterThan(228); expect(Math.abs(at(d, 176, 150) - 130)).toBeLessThan(7); });
test("a ragged edge becomes even and nothing outside is filled", () => { const d = cloth(() => 0); for (let x = 30; x < 270; x += 4) for (let y = 268; y < 270; y++) d[(y * W + x) * 4 + 3] = 0; const rough = (p: Uint8ClampedArray) => { let n = 0; for (let x = 60; x < 239; x++) n += Math.abs(p[(268 * W + x) * 4 + 3] - p[(268 * W + x + 1) * 4 + 3]); return n; }; const before = rough(d); trimEdge(d, W, H); expect(rough(d)).toBeLessThan(before * 0.1); expect(d[3]).toBe(0); expect(d[(150 * W + 150) * 4 + 3]).toBe(255); });
test("jeans and shoes are left as they are", () => { expect(canPress({ category: "tops", subcategory: "Sweater" })).toBe(true); expect(canPress({ category: "bottoms", subcategory: "Baggy jeans" })).toBe(false); expect(canPress({ category: "footwear", subcategory: "Sneakers" })).toBe(false); });
