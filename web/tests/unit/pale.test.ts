import { expect, it } from "vitest";
import { pale } from "@/lib/vision/cutout";
const N = 200;
/** A shirt of 20 pixel checks on a light grey wall. The cutter saw the dark checks only. */
const scene = (cream: number[] | null, wall = [240, 240, 240]) => { const a = new Float32Array(N * N), d = new Uint8ClampedArray(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, on = x >= 40 && x < 160 && y >= 40 && y < 160, light = on && !!cream && (Math.floor(x / 20) + Math.floor(y / 20)) % 2 === 0, gap = !cream && x >= 90 && x < 105 && y >= 80 && y < 150; d.set([...(light ? cream! : on && !gap ? [30, 30, 32] : wall), 255], i * 4); a[i] = on && !light && !gap ? 1 : 0; } return { a, d }; };
it("puts cream checks back that look almost like the wall", () => { const { a, d } = scene([240, 234, 221]); expect(pale(a, d, N, N)).toBeGreaterThan(8); expect(a[90 * N + 90]).toBe(1); let n = 0; for (let y = 62; y < 138; y++) for (let x = 62; x < 138; x++) if (a[y * N + x] < 0.5) n++; expect(n).toBe(0); expect(a[10 * N + 10]).toBe(0); });
it("leaves the gap beside a sleeve and a plain garment alone", () => { const { a, d } = scene(null), was = a.slice(); expect(pale(a, d, N, N)).toBe(0); expect([...a]).toEqual([...was]); });
it("does nothing on a busy background", () => { const { a, d } = scene([240, 234, 221]); for (let i = 0; i < N * N; i += 3) if (!a[i]) d.set([120, 80, 40, 255], i * 4); expect(pale(a, d, N, N)).toBe(0); });
