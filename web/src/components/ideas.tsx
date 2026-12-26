"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { mutate as refresh } from "swr";
import { api, today, useApi } from "@/lib/client";
import { slotOf, type Category, type Item, type Slot } from "@/lib/items";
import { dayNeed, offer } from "@/lib/planner";
import { goesWith, worthAdding, type Idea } from "@/lib/style/ideas";
import type { WishRow } from "@/lib/wish";
import { Dressed } from "./dressed";
import { Empty, Garment, Pick, Problem, Skeletons, toast } from "./ui";
const ROWS: { key: string; name: string; slots: Slot[]; must: boolean }[] = [{ key: "top", name: "Top", slots: ["base", "shirt", "mid"], must: true }, { key: "bottom", name: "Bottom", slots: ["bottom"], must: true }, { key: "shoes", name: "Shoes", slots: ["shoes"], must: true }, { key: "layer", name: "Jacket or coat", slots: ["outer"], must: false }];
const GROUPS: [Idea["group"], string][] = [["layer", "Layers"], ["top", "Other tops"], ["bottom", "Other bottoms"], ["shoes", "Other shoes"]], FEELS = { Mild: 18, Cold: 6, Hot: 32 } as const, low = (t: string) => (t === "T-shirt" ? t : t.toLowerCase());
/** Puts an idea on the wishlist, so it can be mixed with the real clothes in Dress me. */
function Wish({ type, category, colour, hex }: { type: string; category: Category; colour: string; hex: string }) {
  const { data } = useApi<{ wishes: WishRow[] }>("wishes"), [busy, setBusy] = useState(false), name = `${colour} ${low(type)}`, on = data?.wishes.some(w => w.name === name);
  return <button className="lnk text-sm" disabled={busy || on} aria-label={on ? `${name} is on your wishlist` : `Add ${name} to wishlist`} onClick={async () => { setBusy(true); try { const f = new FormData(); f.set("data", JSON.stringify({ name, category, subcategory: type, colour: hex })); await api("wishes", "POST", f); await refresh("wishes"); toast(`${name} is on your wishlist.`); } catch (e) { toast(e); } setBusy(false); }}>{on ? "On your wishlist" : "Add to wishlist"}</button>;
}
export function Ideas() {
  const { data, error, mutate } = useApi<{ items: Item[] }>("items"), qs = useSearchParams(), mine = useMemo(() => (data?.items ?? []).filter(i => i.category !== "basics" && i.laundry !== "gone"), [data]);
  if (error) return <div className="page"><Problem error={error} retry={() => mutate()} /></div>; if (!data) return <div className="page"><Skeletons n={3} h={360} /></div>;
  const feels = Number(qs.get("feels") ?? NaN), ready = ROWS.filter(r => r.must).every(r => mine.some(i => r.slots.includes(slotOf(i))));
  return <div className="page"><div className="head"><div><h1>Ideas</h1><p className="mid mt-2 max-w-[62ch]">Colours and pieces that would suit what you own. They are not in your wardrobe unless it says so.</p></div></div>
    {!mine.length ? <Empty title="Nothing to combine yet" text="Add a few of your clothes. Then you see what would go with them."><Link className="btn" href="/wardrobe/add">Add clothes</Link></Empty> : <div className="grid gap-14">{ready && <Around key={qs.toString()} items={mine} start={(qs.get("items") ?? "").split(",").filter(Boolean)} feels={feels} />}<Most items={mine} /></div>}</div>;
}
/** One outfit from the wardrobe, and what could be put over, under or in place of its pieces. */
function Around({ items, start, feels }: { items: Item[]; start: string[]; feels: number }) {
  const [on, setOn] = useState<Record<string, string | null>>(() => { const own = start.flatMap(id => items.find(i => i.id === id) ?? []), best = own.length ? own : (offer(items, dayNeed(today(), undefined, "sightseeing", undefined), { limit: 1 }).outfits[0]?.ids ?? []).flatMap(id => items.find(i => i.id === id) ?? []); return Object.fromEntries(ROWS.map(r => { const l = best.filter(i => r.slots.includes(slotOf(i))); return [r.key, (l.find(i => slotOf(i) === "mid") ?? l[0])?.id ?? (r.must ? items.find(i => r.slots.includes(slotOf(i)))!.id : null)]; })); });
  const [sky, setSky] = useState<keyof typeof FEELS>(feels >= 27 ? "Hot" : feels < 14 ? "Cold" : "Mild"), worn = ROWS.flatMap(r => items.find(i => i.id === on[r.key]) ?? []), { ideas, off } = goesWith(worn, items, FEELS[sky]);
  return <section aria-label="Around one outfit" className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] gap-x-14 gap-y-10 items-start">
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:sticky lg:top-4"><h2>Start from your clothes</h2><Dressed items={worn} className="w-full max-lg:max-w-[340px]" />
      {ROWS.map(r => { const l = items.filter(i => r.slots.includes(slotOf(i))); return l.length > 0 && <div key={r.key} role="group" aria-label={r.name}><p className="font-semibold mb-1.5">{r.name}</p><div className="flex gap-2 overflow-x-auto p-1 -m-1">{l.map(i => <button key={i.id} aria-label={i.name} title={i.name} aria-pressed={on[r.key] === i.id} className="idea-pick shrink-0" onClick={() => setOn({ ...on, [r.key]: !r.must && on[r.key] === i.id ? null : i.id })}><Garment item={i} className="!grid w-[62px] h-[74px]" /></button>)}</div></div>; })}</div>
    <div className="grid grid-cols-[minmax(0,1fr)] gap-9"><div className="flex flex-wrap items-end justify-between gap-4"><h2>What would go with it</h2><Pick label="Weather" all={Object.keys(FEELS) as (keyof typeof FEELS)[]} value={sky} onChange={setSky} /></div>
      {GROUPS.map(([g, name]) => { const l = ideas.filter(x => x.group === g); return l.length > 0 && <section key={g} aria-label={name}><h3 className="mb-3">{name}</h3><ul className="grid gap-x-8 gap-y-6 grid-cols-[repeat(auto-fill,minmax(min(100%,215px),1fr))]">{l.map(x => <li key={x.type} className="grid gap-3 content-start border-t border-[var(--line)] pt-3"><b className="font-semibold [overflow-wrap:anywhere]">{x.title}</b><ul className="grid gap-3 max-sm:grid-cols-3">{x.shades.map(s => <li key={s.name} className="flex gap-3 items-start max-sm:flex-col max-sm:gap-1.5"><span aria-hidden className="idea-hue" style={{ background: s.hex }} /><span className="min-w-0 leading-snug">{s.name}<span className="block text-sm">{s.own ? <Link className="lnk [overflow-wrap:anywhere]" href={`/wardrobe/${s.own.id}`}>You have one: {s.own.name}</Link> : <Wish type={x.type} category={x.category} colour={s.name} hex={s.hex} />}</span></span></li>)}</ul></li>)}</ul>{off[g].length > 0 && <p className="mid text-[15px] mt-4">Would look out of place here: {off[g].map(low).join(", ")}.</p>}</section>; })}
      <p className="mid text-[15px] max-w-[66ch]">Chosen by rules about colour, layers and how smart each piece is. Try an idea on your clothes: add it to your wishlist, then press Mix in my wishlist in <Link className="underline" href="/dress">Dress me</Link>.</p></div></section>;
}
/** The few pieces that would open the most new outfits with everything in the wardrobe. */
function Most({ items }: { items: Item[] }) {
  const list = useMemo(() => worthAdding(items, 8), [items]); if (!list.length) return null;
  return <section aria-label="What would help most" className="grid gap-5"><div><h2 className="mb-1">What would help most</h2><p className="mid max-w-[66ch]">One piece of each kind, counted against your whole wardrobe.</p></div>
    <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-7">{list.map(b => <li key={b.type} className="flex gap-4 border-t border-[var(--line)] pt-4"><span aria-hidden className="idea-hue" style={{ background: b.hex }} /><span className="min-w-0"><b className="font-semibold block">{b.colour} {low(b.type)}</b>{b.outfits > 0 && <span className="block">{b.outfits >= 40 ? "40 or more" : b.outfits} new {b.outfits === 1 ? "outfit" : "outfits"}</span>}<span className="mid block text-[15px] [overflow-wrap:anywhere]">{b.why}</span><Wish type={b.type} category={b.category} colour={b.colour} hex={b.hex} /></span></li>)}</ul></section>;
}
