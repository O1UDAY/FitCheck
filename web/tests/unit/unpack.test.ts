import { expect, test } from "vitest";
import { half } from "@/lib/vision/unpack";
test("16-bit numbers match the computer's own", () => { const F = (globalThis as unknown as { Float16Array: new (v: number[]) => { buffer: ArrayBuffer } }).Float16Array; for (let i = 0; i < 4000; i++) { const v = (Math.random() - 0.5) * 10 ** (Math.random() * 10 - 7); expect(Math.abs(half(v) - new Uint16Array(new F([v]).buffer)[0])).toBeLessThanOrEqual(1); } expect(half(0)).toBe(0); });
