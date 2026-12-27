"use client";
import { Combo } from "./combo";
import { imageOf, slotOf, thumbOf, type Item, type Slot } from "@/lib/items";
type Box = [left: number, top: number, width: number, height: number];
/** An outfit in layers, the way it is worn, with small things beside it. Clothes that do not make an outfit yet, or belong to a friend, are laid out side by side. */
export function Dressed({ items, className = "", from = thumbOf }: { items: Item[]; className?: string; /** Where the pictures are, when they belong to a friend. */ from?: (i: Item) => string }) {
  const show = items.filter(i => imageOf(i)), has = (...s: Slot[]) => show.filter(i => s.includes(slotOf(i))), outer = has("outer"), tops = has("mid", "shirt", "base"), low = has("bottom"), shoes = has("shoes"), small = show.filter(i => ![...outer, ...tops, ...low, ...shoes].includes(i)).slice(0, 4), layered = outer.length > 0;
  const worn = [...outer, ...tops, ...low, ...shoes], layers = from === thumbOf && tops.length + outer.length > 0 && low.length > 0 && worn.length === items.filter(i => ["tops", "bottoms", "footwear"].includes(i.category)).length, name = `Outfit: ${items.map(i => i.name).join(", ") || "nothing yet"}`;
  if (layers) return <div className={`dressed ${className}`} role="img" aria-label={name}><span className={`laid worn ${small.length ? "worn-with" : ""}`}><Combo own={worn} extra={null} name={name} quiet />{small.length > 0 && <span className="worn-small">{small.map(i => <img key={i.id} src={from(i)} alt="" loading="lazy" decoding="async" draggable={false} />)}</span>}</span></div>;
  const at: [Item, Box][] = [
    ...outer.map((i): [Item, Box] => [i, tops.length ? [0, 1, 56, 55] : [8, 1, 66, 54]]),
    ...tops.map((i, n): [Item, Box] => [i, layered ? [46 + n * 5, 3 + n * 11, 48, 38] : tops.length > 1 ? [2 + n * 32, 1 + n * 5, 54, 44] : [1, 1, 64, 49]]),
    ...low.map((i): [Item, Box] => [i, layered || tops.length > 1 ? [46, 40, 44, 59] : [46, 33, 53, 66]]),
    ...shoes.map((i): [Item, Box] => [i, [4, 70, 40, 29]]),
    ...small.map((i, n): [Item, Box] => [i, (layered || tops.length > 1 ? [[6, 55, 17, 16], [24, 55, 17, 16], [84, 78, 15, 18], [84, 58, 15, 18]] : [[74, 2, 22, 16], [74, 18, 22, 14], [2, 52, 21, 17], [24, 52, 21, 17]])[n] as Box]),
  ];
  return <div className={`dressed ${className}`} role="img" aria-label={name}><span className="laid">{at.map(([i, [left, top, width, height]], n) => <img key={i.id} src={from(i)} alt="" loading="lazy" decoding="async" draggable={false} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, zIndex: n }} />)}</span>{!show.length && <span className="absolute inset-0 grid place-items-center text-sm text-center p-3 text-[var(--tile-ink)]">{items.length ? "These pieces have no pictures" : "Nothing yet"}</span>}</div>;
}
