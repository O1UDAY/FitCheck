"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { mutate as refresh } from "swr";
import { api, today, useApi } from "@/lib/client";
import { slotOf, type Category, type Item, type Slot } from "@/lib/items";
import { dayNeed, offer } from "@/lib/planner";
import { goesWith, worthAdding, type Idea, type Shade } from "@/lib/style/ideas";
import { isShop, wornWith, type Extra } from "@/lib/collage";
import { liking, likedIn, type Like, type Taste } from "@/lib/style/taste";
import { trendsIn } from "@/lib/style/trends";
import { relearn, useTaste } from "./taste";
import type { WishRow } from "@/lib/wish";
import { Dressed, Piece } from "./dressed";
import { Empty, Garment, Modal, Pick, Problem, Skeletons, toast } from "./ui";
const ROWS: { key: string; name: string; slots: Slot[]; must: boolean }[] = [{ key: "top", name: "Top", slots: ["base", "shirt", "mid"], must: true }, { key: "bottom", name: "Bottom", slots: ["bottom"], must: true }, { key: "shoes", name: "Shoes", slots: ["shoes"], must: true }, { key: "layer", name: "Jacket or coat", slots: ["outer"], must: false }];
const GROUPS: [Idea["group"], string][] = [["layer", "Jackets and extras"], ["top", "Other tops"], ["bottom", "Other bottoms"], ["shoes", "Other shoes"]], FEELS = { Mild: 18, Cold: 6, Hot: 32 } as const, low = (t: string) => (t === "T-shirt" ? t : t.toLowerCase());
/** Turns down a suggested piece. The model learns from it and the piece is not suggested again. */
function Nope({ x, s }: { x: Idea; s: Shade }) {
  const [busy, setBusy] = useState(false), name = `${s.name} ${low(x.type)}`;
  return <button className="lnk text-sm" disabled={busy} aria-label={`${name} is not for me`} onClick={async () => { setBusy(true); try { await api("taste", "POST", { piece: { category: x.category, subcategory: x.type, colour: s.hex } }); await relearn(); toast(`${name} will not be suggested again. You can undo this in Account.`); } catch (e) { toast(e); setBusy(false); } }}>Not for me</button>;
}
/** Puts an idea on the wishlist, so it can be mixed with the real clothes in Dress me. */
function Wish({ type, category, colour, hex }: { type: string; category: Category; colour: string; hex: string }) {
  const { data } = useApi<{ wishes: WishRow[] }>("wishes"), [busy, setBusy] = useState(false), name = `${colour} ${low(type)}`, on = data?.wishes.some(w => w.name === name);
  return <button className="lnk text-sm" disabled={busy || on} aria-label={on ? `${name} is on your wishlist` : `Add ${name} to wishlist`} onClick={async () => { setBusy(true); try { const f = new FormData(); f.set("data", JSON.stringify({ name, category, subcategory: type, colour: hex })); await api("wishes", "POST", f); await refresh("wishes"); relearn(); toast(`${name} is on your wishlist.`); } catch (e) { toast(e); } setBusy(false); }}>{on ? "On your wishlist" : "Add to wishlist"}</button>;
}
export function Ideas() {
  const { data, error, mutate } = useApi<{ items: Item[] }>("items"), known = useTaste(), qs = useSearchParams(), taste = known.data?.taste, like = useMemo(() => liking(taste, today()), [taste]), mine = useMemo(() => (data?.items ?? []).filter(i => i.category !== "basics" && i.laundry !== "gone"), [data]);
  if (error) return <div className="page"><Problem error={error} retry={() => mutate()} /></div>; if (!data || (!known.data && !known.error)) return <div className="page"><Skeletons n={3} h={360} /></div>;
  const feels = Number(qs.get("feels") ?? NaN), ready = ROWS.filter(r => r.must).every(r => mine.some(i => r.slots.includes(slotOf(i))));
  return <div className="page"><div className="head"><div><h1>Ideas</h1><p className="mid mt-2 max-w-[62ch]">Colours and pieces that would suit what you own. They are not in your wardrobe unless it says so.</p></div></div>
    {!mine.length ? <Empty title="Nothing to combine yet" text="Add a few of your clothes. Then you see what would go with them."><Link className="btn" href="/wardrobe/add">Add clothes</Link></Empty> : <div className="grid gap-14">{ready && <Around key={qs.toString()} items={mine} start={(qs.get("items") ?? "").split(",").filter(Boolean)} feels={feels} taste={taste} like={like} />}<Most items={mine} like={like} /></div>}</div>;
}
const extra = (x: Idea, s: Shade): Extra => ({ group: x.group, type: x.type, category: x.category, hex: s.hex, own: s.own });
/** What the suggested piece is called, with its design. */
const called = (own: Item[], x: Idea, s: Shade) => { const i = wornWith(own, extra(x, s)).find(isShop); return [s.name, i && i.pattern !== "plain" && i.pattern, low(x.type)].filter(Boolean).join(" "); };
/** Says when a piece is there because of this person's taste or the season. */
function Note({ own, x, s, taste }: { own: Item[]; x: Idea; s: Shade; taste?: Taste }) {
  const i = wornWith(own, extra(x, s)).find(isShop), t = i ? trendsIn(today(), [i]) : [], l = i ? likedIn(taste, [i]) : [], say = [l.length && `Your taste: ${l[0]}`, t.length && `In fashion: ${t[0].name}`].filter(Boolean).join(". ");
  return say ? <p className="mid text-sm">{say}</p> : null;
}
const Get = ({ x, s }: { x: Idea; s: Shade }) => s.own ? <Link className="lnk text-sm [overflow-wrap:anywhere]" href={`/wardrobe/${s.own.id}`}>You have one: {s.own.name}</Link> : <Wish type={x.type} category={x.category} colour={s.name} hex={s.hex} />;
/** What is on the canvas, piece by piece. */
function Parts({ own, x, s }: { own: Item[]; x: Idea; s: Shade }) {
  const kinds = ["tops", "bottoms", "footwear"], all = wornWith(own, extra(x, s)).sort((a, b) => Number(isShop(b)) - Number(isShop(a)) || kinds.indexOf(a.category) - kinds.indexOf(b.category));
  return <div><p className="font-semibold mb-2">In this outfit</p><ul aria-label="In this outfit" className="combo-parts">{all.map(i => <li key={i.id}><span className="combo-cut"><Piece item={i} /></span><span className="min-w-0 leading-snug [overflow-wrap:anywhere]">{isShop(i) ? called(own, x, s) : i.name}<span className="mid block text-sm">{isShop(i) ? "Suggested" : "Yours"}</span></span></li>)}</ul></div>;
}
/** One outfit from the wardrobe, and what could join it or take the place of a piece. */
function Around({ items, start, feels, taste, like }: { items: Item[]; start: string[]; feels: number; taste?: Taste; like: Like }) {
  const [on, setOn] = useState<Record<string, string | null>>(() => { const own = start.flatMap(id => items.find(i => i.id === id) ?? []), best = own.length ? own : (offer(items, dayNeed(today(), undefined, "sightseeing", undefined, [], taste), { limit: 1 }).outfits[0]?.ids ?? []).flatMap(id => items.find(i => i.id === id) ?? []); return Object.fromEntries(ROWS.map(r => { const l = best.filter(i => r.slots.includes(slotOf(i))); return [r.key, (l.find(i => slotOf(i) === "mid") ?? l[0])?.id ?? (r.must ? items.find(i => r.slots.includes(slotOf(i)))!.id : null)]; })); });
  const [sky, setSky] = useState<keyof typeof FEELS>(feels >= 27 ? "Hot" : feels < 14 ? "Cold" : "Mild"), worn = ROWS.flatMap(r => items.find(i => i.id === on[r.key]) ?? []), { ideas, off } = goesWith(worn, items, FEELS[sky], like), [open, setOpen] = useState<number | null>(null), all = GROUPS.flatMap(([g]) => ideas.filter(x => x.group === g).flatMap(x => x.shades.map(s => ({ x, s })))), now = open == null ? undefined : all[open];
  return <section aria-label="Around one outfit" className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] gap-x-14 gap-y-10 items-start">
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:sticky lg:top-4"><h2>Start from your clothes</h2><Dressed items={worn} className="w-full max-w-[400px] mx-auto" />
      {ROWS.map(r => { const l = items.filter(i => r.slots.includes(slotOf(i))); return l.length > 0 && <div key={r.key} role="group" aria-label={r.name}><p className="font-semibold mb-1.5">{r.name}</p><div className="flex gap-2 overflow-x-auto p-1 -m-1">{l.map(i => <button key={i.id} aria-label={i.name} title={i.name} aria-pressed={on[r.key] === i.id} className="idea-pick shrink-0" onClick={() => setOn({ ...on, [r.key]: !r.must && on[r.key] === i.id ? null : i.id })}><Garment item={i} className="!grid w-[62px] h-[74px]" /></button>)}</div></div>; })}</div>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-9"><div className="flex flex-wrap items-end justify-between gap-4"><h2>What would go with it</h2><Pick label="Weather" all={Object.keys(FEELS) as (keyof typeof FEELS)[]} value={sky} onChange={setSky} /></div>
      {GROUPS.map(([g, name]) => { const l = ideas.filter(x => x.group === g); return l.length > 0 && <section key={g} aria-label={name}><h3 className="mb-3">{name}</h3><ul className="combos">{all.map(({ x, s }, n) => x.group === g && <li key={x.type + s.name}><button className="combo-open" aria-label={`Look closer: ${called(worn, x, s)}`} onClick={() => setOpen(n)}><Dressed items={wornWith(worn, extra(x, s))} name={`Outfit with ${called(worn, x, s)}`} /></button><p className="mt-2 leading-snug [overflow-wrap:anywhere]"><span aria-hidden className="combo-dot" style={{ background: s.hex }} />{called(worn, x, s)}</p><Note own={worn} x={x} s={s} taste={taste} /><div className="flex flex-wrap gap-x-4"><Get x={x} s={s} />{!s.own && <Nope x={x} s={s} />}</div></li>)}</ul>{off[g].length > 0 && <p className="mid text-[15px] mt-4">Would look out of place here: {off[g].map(low).join(", ")}.</p>}</section>; })}
      <Modal open={!!now} onClose={() => setOpen(null)} title={now ? called(worn, now.x, now.s) : ""} width={820}>{now && <div className="grid sm:grid-cols-[minmax(0,380px)_minmax(0,1fr)] gap-x-10 gap-y-5 items-start"><Dressed key={open} items={wornWith(worn, extra(now.x, now.s))} name={`Outfit with ${called(worn, now.x, now.s)}, larger`} className="w-full" /><div className="grid gap-5"><p>{now.x.title}. {now.s.why.replace(/\.$/, "")}.</p><Note own={worn} x={now.x} s={now.s} taste={taste} /><Parts own={worn} x={now.x} s={now.s} /><div><Get x={now.x} s={now.s} /></div><div className="flex gap-6"><button className="lnk" onClick={() => setOpen((open! + all.length - 1) % all.length)}>Previous</button><button className="lnk" onClick={() => setOpen((open! + 1) % all.length)}>Next</button></div></div></div>}</Modal>
      <p className="mid text-[15px] max-w-[66ch]">Your own clothes are your own photos. The suggested piece is an example picture of that kind of garment in the colour named, so it is not one exact product.</p>
      <p className="mid text-[15px] max-w-[66ch]">Chosen by colour, weather, how smart each piece is, what you usually pick and a little of fashion this season. Try an idea on your clothes: add it to your wishlist, then press Mix in my wishlist in <Link className="underline" href="/dress">Dress me</Link>.</p></div></section>;
}
/** The few pieces that would open the most new outfits with everything in the wardrobe. */
function Most({ items, like }: { items: Item[]; like: Like }) {
  const list = useMemo(() => worthAdding(items, 8, like), [items, like]); if (!list.length) return null;
  return <section aria-label="What would help most" className="grid gap-5"><div><h2 className="mb-1">What would help most</h2><p className="mid max-w-[66ch]">One piece of each kind, counted against your whole wardrobe.</p></div>
    <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-7">{list.map(b => <li key={b.type} className="flex gap-4 border-t border-[var(--line)] pt-4"><span aria-hidden className="idea-hue" style={{ background: b.hex }} /><span className="min-w-0"><b className="font-semibold block">{b.colour} {low(b.type)}</b>{b.outfits > 0 && <span className="block">{b.outfits >= 40 ? "40 or more" : b.outfits} new {b.outfits === 1 ? "outfit" : "outfits"}</span>}<span className="mid block text-[15px] [overflow-wrap:anywhere]">{b.why}</span><Wish type={b.type} category={b.category} colour={b.colour} hex={b.hex} /></span></li>)}</ul></section>;
}
