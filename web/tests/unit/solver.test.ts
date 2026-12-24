import { expect, it, vi } from "vitest";
import type { ChildProcess } from "node:child_process";
import { solve } from "@/lib/server/solver";
const LP = "Maximize\n obj: 3 a + 2 b\nSubject To\n c1: a + b <= 1\nBinary\n a b\nEnd", state = () => (globalThis as unknown as { __solver: { p: ChildProcess } }).__solver;
it("solves in another process, and a killed solver is replaced without losing the work", async () => {
  expect((await solve(LP)).values).toEqual({ a: 1 }); const first = state().p; expect(first.pid).not.toBe(process.pid);
  const waiting = Promise.all([solve(LP), solve(LP)]); first.kill("SIGKILL"); for (const r of await waiting) expect(r.values).toEqual({ a: 1 }); expect(state().p.pid).not.toBe(first.pid);
  const e = vi.spyOn(console, "error").mockImplementation(() => {}); state().p.kill(); await new Promise(r => setTimeout(r, 200)); expect((await solve(LP)).status).toBe("Optimal"); e.mockRestore();
});
