import type { Candidate } from "../style/score";
import { RULES, type Mode } from "../style/rules";

export type Solve = (lp: string) => Promise<{ status: string; values: Record<string, number> }>;
export type ModelItem = { id: string; g: number; l: number; qty: number; rewear: number; /** Worn against the skin. */ skin?: boolean };
export type ModelInput = {
  occasions: { id: string; date: string; effort?: number; /** Key of the outfit planned before. Changing it costs something, so as few as possible change. */ keep?: string; options: Candidate[] }[]; items: ModelItem[]; dates: string[]; laundryEvery: number | null; mode: Mode;
  maxG: number; maxL: number; fixedG: number; fixedL: number; mustCarry: string[];
  /** Which limits may be broken, at a high cost, to find out what is in the way. */
  relax?: { bag?: boolean; rewear?: boolean };
};
export type Solution = { chosen: Candidate[]; qty: Map<string, number>; worn: Set<string>; overG: number; overL: number; overWear: { id: string; times: number }[]; optimal: boolean };

/** Above every matter of taste, and far below breaking a limit. */
const KEEP = 60;
const f = (n: number) => (Math.round(n * 1000) / 1000).toString();
const sum = (t: [number, string][]) => t.filter(([c]) => c).map(([c, v]) => `${c < 0 ? "-" : "+"} ${f(Math.abs(c))} ${v}`);
const wrap = (parts: string[]) => { const out: string[] = []; for (let i = 0; i < parts.length; i += 8) out.push(parts.slice(i, i + 8).join(" ")); return out.join("\n   ") || "0 zero"; };

/** Splits the trip into stretches between washes. Without laundry the whole trip is one stretch. */
export const windows = (dates: string[], every: number | null) => { const n = every ?? dates.length, out: string[][] = []; for (let i = 0; i < dates.length; i += n) out.push(dates.slice(i, i + n)); return out; };

/**
 * x{o}_{c}: outfit c is worn at occasion o.   y{i}: how many of piece i come along.   d{i}_{t}: piece i is worn on day t.
 * w{i}: piece i is worn while travelling, so it is not in the bag.   r{k}: extra times the same outfit is repeated.
 */
export function buildLp(m: ModelInput) {
  const M = RULES.modes[m.mode], obj: [number, string][] = [], st: string[] = [], bin: string[] = [], gen: string[] = [], bounds: string[] = [];
  const idx = new Map(m.items.map((i, n) => [i.id, n])), day = new Map(m.dates.map((d, n) => [d, n])), W = windows(m.dates, m.laundryEvery);
  const use = new Map<number, Map<number, string[][]>>(), same = new Map<string, Map<string, string[]>>(), tops = new Map<string, { hard: boolean; xs: string[] }[]>(); let uid = 0;
  m.occasions.forEach((o, oi) => {
    const by = new Map<number, string[]>();
    o.options.forEach((c, ci) => { const x = `x${oi}_${ci}`; bin.push(x); obj.push([-c.score * M.score - (c.key === o.keep ? KEEP : 0), x]); const s = same.get(c.key) ?? new Map<string, string[]>(); s.set(o.date, [...(s.get(o.date) ?? []), x]); same.set(c.key, s); for (const id of c.ids) { const i = idx.get(id)!; by.set(i, [...(by.get(i) ?? []), x]); } });
    st.push(`one${oi}: ${wrap(o.options.map((_, ci) => `+ x${oi}_${ci}`))} = 1`);
    for (const [i, xs] of by) {
      const t = day.get(o.date)!;
      st.push(`link${oi}_${i}: ${wrap(xs.map(x => "+ " + x))} - y${i} <= 0`);
      const k = use.get(i) ?? new Map<number, string[][]>(); k.set(t, [...(k.get(t) ?? []), xs]); use.set(i, k);
      // A top that was worn for exercise should not come out again for dinner on the same day.
      if (m.items[i].skin) { const key = `${o.date}|${i}`, l = tops.get(key) ?? []; l.filter(e => e.hard).forEach(e => { const v = `h${uid++}`; obj.push([M.sweat, v]); bounds.push(`0 <= ${v} <= 1`); st.push(`sweat${uid}: ${wrap([...e.xs, ...xs].map(x => "+ " + x))} - ${v} <= 1`); }); l.push({ hard: (o.effort ?? 0) >= 2, xs }); tops.set(key, l); }
      if (oi === 0) { bin.push(`w${i}`); st.push(`wear${i}: w${i} ${xs.map(x => "- " + x).join(" ")} <= 0`); }
    }
  });
  const first = new Set(m.occasions[0]?.options.flatMap(c => c.ids).map(id => idx.get(id)!) ?? []);
  const G: [number, string][] = [], L: [number, string][] = [];
  m.items.forEach((it, i) => {
    gen.push(`y${i}`); bounds.push(`${m.mustCarry.includes(it.id) ? 1 : 0} <= y${i} <= ${it.qty}`);
    G.push([it.g / 1000, `y${i}`]); L.push([it.l, `y${i}`]); obj.push([M.kilo * it.g / 1000 + M.litre * it.l + M.piece, `y${i}`]);
    if (first.has(i)) { G.push([-it.g / 1000, `w${i}`]); L.push([-it.l, `w${i}`]); obj.push([-(M.kilo * it.g / 1000 + M.litre * it.l), `w${i}`]); st.push(`have${i}: w${i} - y${i} <= 0`); }
    const days = use.get(i); if (!days) return;
    W.forEach((w, wi) => {
      const ts = w.map(d => day.get(d)!).filter(t => days.has(t)); if (ts.length <= it.rewear) return;
      for (const t of ts) { bin.push(`d${i}_${t}`); days.get(t)!.forEach((xs, n) => st.push(`day${i}_${t}_${n}: ${wrap(xs.map(x => "+ " + x))} - d${i}_${t} <= 0`)); }
      const s = `s${i}_${wi}`; if (m.relax?.rewear) { obj.push([400, s]); bounds.push(`0 <= ${s} <= 60`); }
      st.push(`wash${i}_${wi}: ${wrap(ts.map(t => `+ d${i}_${t}`))} - ${it.rewear} y${i} ${m.relax?.rewear ? `- ${s}` : ""} <= 0`);
    });
  });
  // Staying in one outfit through a day is fine. Only wearing it again on another day counts as a repeat.
  if (M.repeat) for (const byDay of same.values()) if (byDay.size > 1) { const xs = [...byDay.values()].map(l => { if (l.length < 2) return l[0]; const z = `z${uid++}`; bin.push(z); l.forEach((x, n) => st.push(`any${uid}_${n}: ${x} - ${z} <= 0`)); return z; }),  r = `r${uid++}`; obj.push([M.repeat, r]); bounds.push(`0 <= ${r} <= 99`); st.push(`rep${uid}: ${wrap(xs.map(x => "+ " + x))} - ${r} <= 1`); }
  if (m.relax?.bag) { obj.push([300, "sG"], [60, "sL"]); bounds.push("0 <= sG <= 999", "0 <= sL <= 9999"); }
  const lim = (name: string, t: [number, string][], max: number, s: string) => { if (t.length) st.push(`${name}: ${wrap(sum(t))} ${m.relax?.bag ? `- ${s}` : ""} <= ${f(max)}`); };
  lim("weight", G, (m.maxG - m.fixedG) / 1000, "sG"); lim("volume", L, m.maxL - m.fixedL, "sL");
  return `Minimize\n obj: ${wrap(sum(obj))}\nSubject To\n ${st.join("\n ")}\nBounds\n ${bounds.join("\n ")}\nBinary\n ${wrap([...new Set(bin)])}\nGeneral\n ${wrap(gen)}\nEnd\n`;
}

export async function solveModel(m: ModelInput, solve: Solve): Promise<Solution | null> {
  const { status, values: v } = await solve(buildLp(m));
  const on = (n: string) => (v[n] ?? 0) > 0.5;
  const chosen = m.occasions.map((o, oi) => o.options.find((_, ci) => on(`x${oi}_${ci}`)));
  if (/infeasible|error/i.test(status) || chosen.some(c => !c)) { if (!/infeasible|time limit/i.test(status)) throw new Error(`The packing solver stopped: ${status}`); return null; }
  const qty = new Map<string, number>(), worn = new Set<string>(), over = new Map<string, number>();
  const used = new Set((chosen as Candidate[]).flatMap(c => c.ids));
  m.items.forEach((it, i) => {
    const n = Math.round(v[`y${i}`] ?? 0); if (n && (used.has(it.id) || m.mustCarry.includes(it.id))) qty.set(it.id, n); if (chosen[0]?.ids.includes(it.id)) worn.add(it.id);
    windows(m.dates, m.laundryEvery).forEach((_, wi) => { const s = Math.round(v[`s${i}_${wi}`] ?? 0); if (s) over.set(it.id, Math.max(s, over.get(it.id) ?? 0)); });
  });
  return { chosen: chosen as Candidate[], qty, worn, overG: Math.max(0, (v.sG ?? 0) * 1000), overL: Math.max(0, v.sL ?? 0), overWear: [...over].map(([id, times]) => ({ id, times })), optimal: status === "Optimal" };
}
