"use client";
import { useState } from "react";
import { imageOf, slotOf, thumbOf, type Item } from "@/lib/items";
import { Z } from "@/lib/figure";
import { addLook, choosePose, useLook } from "@/lib/photos";
import { lookOf } from "@/lib/looks";
import { allReady, SmallLook } from "./studio/look";
import { Pick, toast } from "./ui";
/** Adds a photo from this phone or computer as the photo of the outfit, or replaces the one there is. */
export function AddPhoto({ items }: { items: Item[] }) { const { src } = useLook(items), [busy, setBusy] = useState(false); return lookOf(items) && !allReady(items) ? <label className="lnk cursor-pointer focus-within:outline-2 outline-[var(--accent)] outline-offset-4">{busy ? "Adding the photo" : src ? "Change photo" : "Add photo"}<input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setBusy(true); try { await addLook(items, f); toast("Photo added to this outfit."); } catch (x) { toast(x); } setBusy(false); }} /></label> : null; }
/** Lets you see the same outfit in another pose, when there is more than one photo to choose from. */
export function Poses({ items, photo }: { items: Item[]; photo?: boolean }) { const { poses, pose } = useLook(items, photo); return poses.length > 1 && !allReady(items) ? <Pick label="Pose" all={poses} value={pose} onChange={choosePose} /> : null; }
/** An outfit on the studio photograph, made from your own garment photos. Pieces that are not prepared yet are shown laid flat. */
export function Dressed(p: { items: Item[]; className?: string; onPick?: (i: Item) => void; /** Have the photo made when it is missing. */ photo?: boolean }) { return allReady(p.items) ? <SmallLook items={p.items} className={p.className} /> : <Kept {...p} />; }
/** A photo of the outfit that was saved earlier, if there is one. */
function Kept(p: { items: Item[]; className?: string; onPick?: (i: Item) => void; photo?: boolean }) {
  const { src, making, error, loading } = useLook(p.items, p.photo);
  if (src) return <div className={`relative dressed photo ${p.className ?? ""}`} role="img" aria-label={`Person wearing ${p.items.map(i => i.name).join(", ")}`}><img key={src} src={src} alt="" className="look" />{making && <p role="status" className="note">Making this pose</p>}</div>;
  if (loading) return <div className={`relative dressed ${p.className ?? ""}`} style={{ aspectRatio: "700/1740" }} />;
  if (!p.photo || !(making || error)) return <Flat {...p} />;
  return <div className={`relative dressed-wait ${p.className ?? ""}`}><Flat {...p} className="h-full" /><p role="status" className="note">{making ? "Making a real photo of this outfit" : error}</p></div>;
}
/** The pieces laid out from top to bottom, the way they are worn. */
function Flat({ items, className = "", onPick }: { items: Item[]; className?: string; onPick?: (i: Item) => void }) {
  const show = items.filter(i => imageOf(i)).sort((a, b) => ROW(a) - ROW(b) || Z[slotOf(b)] - Z[slotOf(a)]);
  return <div className={`relative dressed ${className}`} style={{ aspectRatio: "700/1740" }} role="img" aria-label={`${items.map(i => i.name).join(", ") || "Nothing"}, laid flat`}>
    <div className="absolute inset-0 grid gap-1 place-items-center content-center">{show.slice(0, 5).map(i => <img key={i.id} src={thumbOf(i)} alt="" className="min-h-0 max-w-full object-contain" style={{ maxHeight: `${88 / Math.min(5, show.length)}%` }} />)}</div>
    {onPick && <div className="absolute inset-0">{show.map(i => { const [t, h, l, w] = AREA[slotOf(i)] ?? [90, 6, 40, 20]; return <button key={i.id} type="button" aria-label={i.name} title={i.name} onClick={() => onPick(i)} className="absolute" style={{ top: `${t}%`, height: `${h}%`, left: `${l}%`, width: `${w}%`, zIndex: Z[slotOf(i)] }} />; })}</div>}
  </div>;
}
const ROW = (i: Item) => ({ tops: 0, bottoms: 1, footwear: 2 } as Record<string, number>)[i.category] ?? 3;
/** Where each kind of piece sits on the figure, for pressing it. */
const AREA: Partial<Record<string, [number, number, number, number]>> = { head: [3, 6, 38, 24], eyes: [8, 3, 40, 20], neck: [15, 8, 38, 24], outer: [18, 30, 12, 76], mid: [22, 26, 30, 40], shirt: [22, 26, 34, 32], base: [22, 26, 38, 24], bottom: [48, 42, 26, 48], shoes: [91, 7, 24, 52], hand: [52, 18, 2, 20], wrist: [46, 6, 72, 14] };
