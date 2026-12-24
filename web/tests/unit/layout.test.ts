import { describe, expect, it } from "vitest";
import { innerSize, layout, lidRest, type Placed } from "@/lib/trips/layout";
const { X, Y, Z } = innerSize("suitcase", 40), apart = (a: Placed, b: Placed) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 0.03 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2 - 0.03 || a.y >= b.y + b.h - 1e-6 || b.y >= a.y + a.h - 1e-6;
const some = [8, 3, 2.4, 2.4, 1.2, 0.8, 0.8, 0.1, 5].map((l, i) => ({ key: "k" + i, l, pos: null as number[] | null }));
describe("bag layout", () => {
  it("has the stated volume inside", () => { for (const k of ["suitcase", "backpack"] as const) for (const l of [10, 40, 90]) { const s = innerSize(k, l); expect(s.X * s.Y * s.Z).toBeCloseTo(l, 5); } });
  it("never puts two blocks in the same place, and keeps them inside the walls", () => { const p = layout(some, X, Z); expect(p).toHaveLength(9); for (const a of p) { expect(Math.abs(a.x) + a.w / 2).toBeLessThanOrEqual(X / 2 + 1e-6); expect(Math.abs(a.z) + a.d / 2).toBeLessThanOrEqual(Z / 2 + 1e-6); for (const b of p) if (a !== b) expect(apart(a, b), `${a.key} and ${b.key}`).toBe(true); } });
  it("gives the same answer whatever the order", () => { const by = (a: Placed[]) => [...a].sort((x, y) => x.key.localeCompare(y.key)); expect(by(layout([...some].reverse(), X, Z))).toEqual(by(layout(some, X, Z))); });
  it("honours saved positions and pulls outside ones back in", () => { const p = layout([{ key: "a", l: 2, pos: [9, 0, 9] }], X, Z)[0]; expect(p.x + p.w / 2).toBeCloseTo(X / 2); });
  it("lets the lid close only when nothing is above the rim", () => { expect(lidRest(layout(some.slice(1, 4), X, Z), Y, Z)).toBe(0); expect(lidRest(layout([...some, ...some.map(s => ({ ...s, key: s.key + "b" })), ...some.map(s => ({ ...s, key: s.key + "c" }))], X, Z), Y, Z)).toBeGreaterThan(0); });
});
