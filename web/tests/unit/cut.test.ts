import { expect, it } from "vitest";
import { similar } from "@/lib/studio/cut";
it("clears only the plain area that was pressed", () => { const w = 40, d = new Uint8ClampedArray(w * w * 4).fill(255); for (let y = 10; y < 30; y++) for (let x = 10; x < 30; x++) d.set([90, 40, 40, 255], (y * w + x) * 4); d.set([255, 255, 255, 255], (20 * w + 20) * 4); const hit = similar(d, w, w, [[1, 1]], 20); expect(hit[0]).toBe(1); expect(hit[15 * w + 15]).toBe(0); expect(hit[20 * w + 20]).toBe(0); });
