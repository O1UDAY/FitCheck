"use client";
import { useEffect, useRef, useState } from "react";
import type { Item } from "@/lib/items";
import { combo, pieceOf, type Extra } from "@/lib/studio/combo";
import { loadMan } from "@/lib/studio/wear";
/** The part of the studio photo with the man in it. */
const FRAME = [0.222, 0.02, 0.59, 0.962];
let line: Promise<unknown> = Promise.resolve();
/** One picture at a time, with a pause between them, so the page keeps reacting while a long list is drawn. */
const queue = (job: () => Promise<void>) => { line = line.then(() => new Promise(r => setTimeout(r, 12))).then(job).catch(() => {}); };
/** Your clothes with one suggested piece, worn together. It is drawn when it comes near the screen. */
export function Combo({ own, extra, name, className = "", big = false }: { own: Item[]; extra: Extra | null; name: string; className?: string; big?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), [state, setState] = useState<"wait" | "done" | "bad">("wait"), key = JSON.stringify([own.map(i => [i.id, i.cutout_file, i.studio, i.subcategory, i.fit]), extra && [extra.group, extra.type, extra.hex, extra.own?.id]]);
  useEffect(() => {
    let on = true, near = false; const el = box.current!;
    const draw = () => queue(async () => { if (!on || !near) return; near = false; try { const c = await combo(await loadMan(!big), own, extra), o = ref.current; if (!on || !o) return; const w = big ? 700 : 340; o.width = w; o.height = w * 2; const g = o.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(c, FRAME[0] * c.width, FRAME[1] * c.height, FRAME[2] * c.width, FRAME[3] * c.height, 0, 0, o.width, o.height); setState("done"); eye.disconnect(); } catch { if (on) setState("bad"); } });
    const eye = new IntersectionObserver(l => { const was = near; near = l.at(-1)!.isIntersecting; if (near && !was) draw(); }, { rootMargin: "300px" }); eye.observe(el); return () => { on = false; eye.disconnect(); };
    /* the key stands for everything that changes the picture */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, big]);
  return <div ref={box} role="img" aria-label={name} data-testid="combo" data-state={state} className={`combo ${className}`}><canvas ref={ref} />{state === "bad" && <span className="combo-bad">This picture could not be loaded.</span>}</div>;
}
/** One piece of the outfit by itself. */
export function Cut({ own, extra, item }: { own: Item[]; extra: Extra | null; item: Item }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let on = true; pieceOf(own, extra, item)?.pic().then(p => { const c = ref.current; if (!on || !c) return; const k = Math.min(112 / p.width, 128 / p.height), w = p.width * k, h = p.height * k; c.width = 112; c.height = 128; const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(p, (112 - w) / 2, (128 - h) / 2, w, h); }).catch(() => {}); return () => { on = false; }; /* drawn once for each view */ }, [own, extra, item]);
  return <canvas ref={ref} aria-hidden width={112} height={128} className="combo-cut" />;
}
