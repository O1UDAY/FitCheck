"use client";
import { boxOf, FORM_BOX, inFrame, WORN, wornImage, Z } from "@/lib/figure";
import { imageOf, slotOf, type Item } from "@/lib/items";
/** An outfit on the studio form. It shows how pieces go together, not how they fit a person. */
export function Dressed({ items, className = "", onPick }: { items: Item[]; className?: string; onPick?: (i: Item) => void }) {
  return <div className={`relative ${className}`} style={{ aspectRatio: "700/1740" }} role="img" aria-label={`Studio form wearing ${items.map(i => i.name).join(", ") || "nothing"}`}>
    <img src="/garments/form.webp" alt="" className="absolute max-w-none" style={inFrame(FORM_BOX)} />
    {items.filter(i => imageOf(i)).map(i => <img key={i.id} src={wornImage(i, imageOf(i))} alt="" onClick={onPick && (() => onPick(i))} className={`absolute max-w-none object-top ${onPick ? "cursor-pointer" : ""}`} style={{ ...inFrame(boxOf(i)), zIndex: Z[slotOf(i)], objectFit: i.sample_key && (WORN[i.sample_key] || true) ? "fill" : "contain" }} />)}
  </div>;
}
