"use client";
import { useEffect, useRef, useState } from "react";
import { imageOf, slotOf, type Item } from "@/lib/items";
import { Z } from "@/lib/figure";
import { chosen, parts } from "@/lib/body/chosen";
import { canShow, wear } from "@/lib/body/wear";
import { useLook } from "@/lib/photos";
/** An outfit on a real person when a photo of it was made, and on the studio figure until then. */
export function Dressed(p: { items: Item[]; className?: string; onPick?: (i: Item) => void; /** Have the photo made when it is missing. */ photo?: boolean }) {
  const { src, making, error, loading } = useLook(p.items, p.photo);
  if (src) return <div className={`relative dressed photo ${p.className ?? ""}`} role="img" aria-label={`Person wearing ${p.items.map(i => i.name).join(", ")}`}><img key={src} src={src} alt="" className="look" /></div>;
  // Wait for the list of photos before drawing in 3D, which is slow and would only flash by.
  if (loading) return <div className={`relative dressed ${p.className ?? ""}`} style={{ aspectRatio: "700/1740" }} />;
  if (!p.photo || !(making || error)) return <Figure {...p} />;
  return <div className={`relative dressed-wait ${p.className ?? ""}`}><Figure {...p} className="h-full" /><p role="status" className="note">{making ? "Making a real photo of this outfit" : error}</p></div>;
}
/** An outfit worn by the studio figure. Without 3D it becomes a tidy flat lay of the same pieces. */
function Figure({ items, className = "", onPick }: { items: Item[]; className?: string; onPick?: (i: Item) => void }) {
  const box = useRef<HTMLDivElement>(null), [near, setNear] = useState(false), [src, setSrc] = useState(""), [flat, setFlat] = useState(false), key = items.map(i => `${i.id}${i.colour}${i.subcategory}${i.pattern}${i.fit}`).join();
  useEffect(() => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { setNear(true); o.disconnect(); } }, { rootMargin: "200px" }); if (box.current) o.observe(box.current); return () => o.disconnect(); }, []);
  useEffect(() => { if (!near) return; let on = true; (async () => { try { if (!items.some(canShow)) throw new Error("nothing to show"); const { outfitPicture } = await import("@/lib/body/snapshot"), me = parts(chosen()), w = wear(items, me.who), u = await outfitPicture({ ...me, clothes: w.clothes, extras: w.extras }); if (on) { setSrc(u); setFlat(false); } } catch { if (on) setFlat(true); } })(); return () => { on = false; }; /* the key stands for everything about the pieces that changes the picture */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, key]);
  const show = items.filter(i => imageOf(i)).sort((a, b) => Z[slotOf(b)] - Z[slotOf(a)]);
  return <div ref={box} className={`relative dressed ${className}`} style={{ aspectRatio: "700/1740" }} role="img" aria-label={`Figure wearing ${items.map(i => i.name).join(", ") || "nothing"}`}>
    {flat ? <div className="absolute inset-0 grid gap-1 place-items-center content-center">{show.slice(0, 5).map(i => <img key={i.id} src={`${imageOf(i)}?w=512`} alt="" className="min-h-0 max-w-full object-contain" style={{ maxHeight: `${88 / Math.min(5, show.length)}%` }} />)}</div> : src ? <img src={src} alt="" className="absolute inset-0 size-full object-contain" /> : <div className="absolute inset-0 grid gap-1 place-items-center content-center opacity-60">{show.slice(0, 5).map(i => <img key={i.id} src={`${imageOf(i)}?w=512`} alt="" className="min-h-0 max-w-full object-contain" style={{ maxHeight: `${88 / Math.min(5, show.length)}%` }} />)}</div>}
    {onPick && <div className="absolute inset-0">{show.map(i => { const [t, h, l, w] = AREA[slotOf(i)] ?? [90, 6, 40, 20]; return <button key={i.id} type="button" aria-label={i.name} title={i.name} onClick={() => onPick(i)} className="absolute" style={{ top: `${t}%`, height: `${h}%`, left: `${l}%`, width: `${w}%`, zIndex: Z[slotOf(i)] }} />; })}</div>}
  </div>;
}
/** Where each kind of piece sits on the figure, for pressing it. */
const AREA: Partial<Record<string, [number, number, number, number]>> = { head: [3, 6, 38, 24], eyes: [8, 3, 40, 20], neck: [15, 8, 38, 24], outer: [18, 30, 12, 76], mid: [22, 26, 30, 40], shirt: [22, 26, 34, 32], base: [22, 26, 38, 24], bottom: [48, 42, 26, 48], shoes: [91, 7, 24, 52], hand: [52, 18, 2, 20], wrist: [46, 6, 72, 14] };
