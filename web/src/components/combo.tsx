"use client";
import { useEffect, useRef, useState } from "react";
import type { Item } from "@/lib/items";
import { combo, pieceOf, type Extra } from "@/lib/studio/combo";
import { FRAME, loadMan } from "@/lib/studio/wear";
/** Finished pictures, so the same outfit on another page or day is not drawn again. */
const made = new Map<string, HTMLCanvasElement>();
let line: Promise<unknown> = Promise.resolve();
/** One picture at a time, with a pause between them, so the page keeps reacting while a long list is drawn. */
const queue = (job: () => Promise<void>) => { line = line.then(() => new Promise(r => setTimeout(r, 12))).then(job).catch(() => {}); };
/** Clothes in layers, the way they are worn, with nobody in them. It is drawn when it comes near the screen. */
export function Combo({ own, extra, name, className = "", big = false, quiet = false }: { /** Already named by what is around it. */ quiet?: boolean; own: Item[]; extra: Extra | null; name: string; className?: string; big?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), [state, setState] = useState<"wait" | "done" | "bad">("wait"), key = JSON.stringify([own.map(i => [i.id, i.cutout_file, i.studio, i.subcategory, i.fit]), extra && [extra.group, extra.type, extra.hex, extra.own?.id]]);
  useEffect(() => {
    let on = true, near = false; const el = box.current!;
    const draw = () => queue(async () => { if (!on || !near) return; near = false; try { const id = big + key; let c = made.get(id); if (!c) { const p = await combo(await loadMan(!big), own, extra), w = big ? 700 : 340; c = document.createElement("canvas"); c.width = w; c.height = w * 1.8; const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(p, FRAME[0] * p.width, FRAME[1] * p.height, FRAME[2] * p.width, FRAME[3] * p.height, 0, 0, c.width, c.height); made.set(id, c); if (made.size > 60) made.delete(made.keys().next().value!); } const o = ref.current; if (!on || !o) return; o.width = c.width; o.height = c.height; o.getContext("2d")!.drawImage(c, 0, 0); setState("done"); eye.disconnect(); } catch { if (on) setState("bad"); } });
    const eye = new IntersectionObserver(l => { const was = near; near = l.at(-1)!.isIntersecting; if (near && !was) draw(); }, { rootMargin: "300px" }); eye.observe(el); return () => { on = false; eye.disconnect(); };
    /* the key stands for everything that changes the picture */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, big]);
  return <div ref={box} {...(quiet ? {} : { role: "img", "aria-label": name })} data-testid="combo" data-state={state} className={`combo ${className}`}><canvas ref={ref} />{state === "bad" && <span className="combo-bad">This picture could not be loaded.</span>}</div>;
}
/** One piece of the outfit by itself. */
export function Cut({ own, extra, item }: { own: Item[]; extra: Extra | null; item: Item }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let on = true; pieceOf(own, extra, item)?.pic().then(p => { const c = ref.current; if (!on || !c) return; const k = Math.min(112 / p.width, 128 / p.height), w = p.width * k, h = p.height * k; c.width = 112; c.height = 128; const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(p, (112 - w) / 2, (128 - h) / 2, w, h); }).catch(() => {}); return () => { on = false; }; /* drawn once for each view */ }, [own, extra, item]);
  return <canvas ref={ref} aria-hidden width={112} height={128} className="combo-cut" />;
}
