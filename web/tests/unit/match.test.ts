import { expect, it } from "vitest";
import { mainColour, matchColour } from "@/lib/vision/match";
const cloth = (rgb: number[], print?: number[], shade = 0) => { const N = 80, d = new Uint8ClampedArray(N * N * 4); for (let i = 0; i < N * N; i++) { const p = print && i % N > 30 && i % N < 45 && i > N * 20 && i < N * 40 ? print : rgb, s = shade * Math.sin(i / 9); d.set([p[0] + s, p[1] + s, p[2] + s, 255], i * 4); } return d; };
const at = (d: Uint8ClampedArray, x: number, y: number) => [...d.slice((y * 80 + x) * 4, (y * 80 + x) * 4 + 3)];
const near = (a: number[], b: number[], by: number) => a.every((v, i) => Math.abs(v - b[i]) <= by);
it("gives a grey redraw of olive trousers their olive back", () => { const olive = [92, 94, 62], d = matchColour(cloth([88, 88, 90], undefined, 6), cloth(olive, undefined, 6)); expect(near(at(d, 0, 0), olive, 8)).toBe(true); });
it("leaves a white print white while the cloth changes", () => { const d = matchColour(cloth([30, 90, 60], [245, 245, 245]), cloth([20, 70, 80], [245, 245, 245])); expect(near(at(d, 36, 30), [245, 245, 245], 4)).toBe(true); expect(near(at(d, 5, 5), [20, 70, 80], 5)).toBe(true); });
it("does not touch a picture that already has the right colour, or an empty one", () => { const d = cloth([120, 60, 40]); expect([...matchColour(d.slice(), d)]).toEqual([...d]); expect(mainColour(new Uint8ClampedArray(400))).toBeNull(); });
