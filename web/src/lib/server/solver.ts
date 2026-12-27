import "server-only";
import { fork, type ChildProcess } from "node:child_process";
import { setPriority } from "node:os";
import path from "node:path";
import type { Solve } from "../trips/model";
type Reply = { id: number; status: string; values: Record<string, number>; error?: string };
type Job = { id: number; lp: string; tries: number; done: (r: Reply) => void };
type State = { p: ChildProcess | null; wait: Map<number, Job>; n: number };
const g = globalThis as unknown as { __solver?: State }, S = (g.__solver ??= { p: null, wait: new Map(), n: 0 });
const send = (j: Job) => { j.tries++; child().send({ id: j.id, lp: j.lp, seconds: 7 }, e => { if (e) S.p?.kill(); }); };
/** The solver runs in its own process, without the site's secrets. If it dies, waiting work is tried once more in a new one. */
function child() {
  if (S.p) return S.p;
  const p = fork(path.join(/* turbopackIgnore: true */ process.cwd(), "workers", "highs.mjs"), { execArgv: [], env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } as unknown as NodeJS.ProcessEnv });
  // Planning can keep the processor busy for seconds. Pages for other visitors go first, but it must still get a turn when the processor is full.
  try { if (p.pid) setPriority(p.pid, 10); } catch { /* It still works, only less politely. */ }
  let over = false;
  const stop = (why: unknown) => { if (over) return; over = true; if (S.p === p) S.p = null; for (const j of [...S.wait.values()]) if (j.tries < 2) send(j); else { S.wait.delete(j.id); j.done({ id: j.id, status: "Error", values: {}, error: `The solver process stopped (${why}).` }); } };
  p.on("message", m => { const r = m as Reply, j = S.wait.get(r.id); S.wait.delete(r.id); j?.done(r); }); p.on("error", stop); p.on("exit", (code, signal) => stop(signal ?? code));
  p.unref(); p.channel?.unref();
  return (S.p = p);
}
export const solve: Solve = lp => new Promise(ok => { const j: Job = { id: ++S.n, lp, tries: 0, done: r => { if (r.error) console.error("Solver:", r.error); ok(r); } }; S.wait.set(j.id, j); send(j); });
