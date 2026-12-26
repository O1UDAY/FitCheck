"use client";
import { useEffect, useRef } from "react";
import { imageOf, type Item } from "@/lib/items";
import { useLook } from "@/lib/photos";
import { Dressed } from "./dressed";
const ROWS = [["tops", "top", 31], ["bottoms", "bottoms", 62], ["footwear", "shoes", 92]] as const;
type Row = (typeof ROWS)[number][0];
/** Puts `next` on in place of whatever is worn in the same part of the outfit. */
export const putOn = (on: Item[], next: Item) => [...on.filter(i => i.category !== next.category), next].sort((a, b) => ROWS.findIndex(r => r[0] === a.category) - ROWS.findIndex(r => r[0] === b.category));
/** The outfit on a person, with arrows beside each part to flip through what you own. A swipe over the chest, legs or feet does the same. */
export function Mixer({ items, on, onChange }: { items: Item[]; on: Item[]; onChange: (on: Item[]) => void }) {
  const from = useRef<[number, number] | null>(null), rack = (r: Row) => items.filter(i => i.category === r && i.laundry !== "away" && imageOf(i));
  const step = (r: Row, d: number) => { const l = rack(r); if (l.length < 2) return; const worn = on.filter(i => i.category === r).at(-1), at = l.findIndex(i => i.id === worn?.id); onChange(putOn(on, l[(at + d + l.length) % l.length])); };
  return <div className="mixer" onPointerDown={e => { from.current = [e.clientX, e.clientY]; }} onPointerCancel={() => { from.current = null; }} onPointerUp={e => { const f = from.current; from.current = null; if (!f) return; const dx = e.clientX - f[0], dy = e.clientY - f[1]; if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.4) return; const b = e.currentTarget.getBoundingClientRect(), y = (f[1] - b.top) / b.height; step(y < 0.48 ? "tops" : y < 0.85 ? "bottoms" : "footwear", dx < 0 ? 1 : -1); }}>
    <Dressed items={on} photo />
    {ROWS.map(([r, name, top]) => rack(r).length > 1 && <div key={r} className="mix-row" style={{ top: `${top}%` }}><button aria-label={`Previous ${name}`} onClick={() => step(r, -1)}><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4 6 10l6 6" /></svg></button><button aria-label={`Next ${name}`} onClick={() => step(r, 1)}><svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m8 4 6 6-6 6" /></svg></button></div>)}
    <p className="sr-only" role="status">Wearing {on.map(i => i.name).join(", ")}</p>
    {ROWS.map(([r]) => { const l = rack(r), at = l.findIndex(i => on.some(o => o.id === i.id)); return l.length > 1 && [1, -1].map(d => { const n = l[(at + d + l.length) % l.length]; return <Ahead key={r + d} items={putOn(on, n)} />; }); })}
  </div>;
}
/** Loads the photo one step away, so flipping shows it at once. */
function Ahead({ items }: { items: Item[] }) { const { src } = useLook(items); useEffect(() => { if (src) new Image().src = src; }, [src]); return null; }
