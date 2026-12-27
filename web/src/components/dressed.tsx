"use client";
import { useEffect, useRef, useState } from "react";
import { canvas, loadImage } from "@/lib/client";
import { hasPicture, isShop, lay, stockOf, type Stock } from "@/lib/collage";
import { dye } from "@/lib/dye";
import { slotOf, thumbOf, type Item } from "@/lib/items";
/** Dyed pictures, so a colour seen before is not worked out again. */
const made = new Map<string, HTMLCanvasElement>();
let line: Promise<unknown> = Promise.resolve();
/** One picture at a time, with a pause between them, so the page keeps reacting while a long list is filled. */
const queue = (job: () => Promise<void>) => { line = line.then(() => new Promise(r => setTimeout(r, 8))).then(job).catch(() => {}); };
async function dyed(s: Stock, hex: string) {
  const k = s.file + hex, old = made.get(k); if (old) return old; const im = await loadImage(`/shop/${s.file}.webp`), c = canvas(im.naturalWidth, im.naturalHeight); c.getContext("2d", { willReadFrequently: true })!.drawImage(im, 0, 0);
  const o = dye(c, hex, s); if (s.own) o.getContext("2d")!.drawImage(await loadImage(`/shop/${s.file}-own.webp`), 0, 0, o.width, o.height); made.set(k, o); if (made.size > 90) made.delete(made.keys().next().value!); return o;
}
/** A suggested piece in the suggested colour. It is made when it comes near the screen. */
function Dyed({ item, style, className }: { item: Item; style?: React.CSSProperties; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null), [state, setState] = useState<"wait" | "done" | "bad">("wait"), { subcategory: type, colour: hex, pattern } = item;
  useEffect(() => {
    let on = true, near = false; const el = ref.current!;
    const eye = new IntersectionObserver(l => { const was = near; near = l.at(-1)!.isIntersecting; if (near && !was) queue(async () => { if (!on || !near) return; near = false; try { const p = await dyed(stockOf({ subcategory: type, pattern }), hex); if (!on) return; el.width = p.width; el.height = p.height; el.getContext("2d")!.drawImage(p, 0, 0); setState("done"); eye.disconnect(); } catch { if (on) setState("bad"); } }); }, { rootMargin: "300px" });
    eye.observe(el); return () => { on = false; eye.disconnect(); };
  }, [type, hex, pattern]);
  return <canvas ref={ref} data-testid="dyed" data-state={state} className={className} style={style} />;
}
/** The picture of one piece. */
export function Piece({ item, from = thumbOf, ...rest }: { item: Item; from?: (i: Item) => string; style?: React.CSSProperties; className?: string }) { return isShop(item) ? <Dyed key={item.id} item={item} {...rest} /> : <img src={from(item)} alt="" loading="lazy" decoding="async" draggable={false} {...rest} />; }
/** An outfit on a canvas: its pieces side by side, each one whole. */
export function Dressed({ items, className = "", name, from }: { items: Item[]; className?: string; /** What it is called for people who cannot see it. */ name?: string; /** Where the pictures are, when they belong to a friend. */ from?: (i: Item) => string }) {
  const big = ["outer", "mid", "shirt", "base", "bottom", "shoes"], all = items.filter(hasPicture), small = all.filter(i => !big.includes(slotOf(i))), show = all.filter(i => !small.includes(i) || small.indexOf(i) < 4);
  return <div className={`dressed ${className}`} role="img" aria-label={name ?? `Outfit: ${items.map(i => i.name).join(", ") || "nothing yet"}`}><span className="laid">{lay(show).map(([i, [left, top, width, height]]) => <Piece key={i.id} item={i} from={from} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }} />)}</span>{!show.length && <span className="absolute inset-0 grid place-items-center text-sm text-center p-3 text-[var(--tile-ink)]">{items.length ? "These pieces have no pictures" : "Nothing yet"}</span>}</div>;
}
