"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useApi } from "@/lib/client";
import { CATEGORY_NAMES, PATTERNS, TYPES, type Category, type Item } from "@/lib/items";
import { insights, lookFor, type Wanted } from "@/lib/own";
import { family } from "@/lib/style/colour";
import { around, suggest } from "@/lib/vision/classify";
import { applyMask, coloursOf, coverage, decode, findSubject, FULL, hasAlpha, prepare, trim } from "@/lib/vision/cutout";
import { Empty, Garment, Problem, Skeletons, toast } from "./ui";
export const STATE: Record<Item["laundry"], string> = { clean: "With me, clean", dirty: "With me, needs a wash", washing: "In the wash", away: "Not with me" };
const Row = ({ items, note }: { items: Item[]; note: (i: Item) => string }) => <ul className="grid-auto" style={{ "--min": "130px" } as React.CSSProperties}>{items.map(i => <li key={i.id}><Link href={`/wardrobe/${i.id}`} className="block"><Garment item={i} className="!grid h-40" /><span className="block mt-1.5 font-semibold leading-snug">{i.name}</span><span className="mid text-sm">{note(i)}</span></Link></li>)}</ul>;
const money = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: n < 100 ? 2 : 0 }), said = (l: string[]) => l.join(" and ");
export function Owned() {
  const { data, error, mutate } = useApi<{ items: Item[] }>("items"), items = data?.items;
  if (error) return <div className="page"><Problem error={error} retry={() => mutate()} /></div>; if (!items) return <div className="page"><Skeletons n={4} h={260} /></div>;
  return <div className="page"><div className="head"><h1>What I own</h1><Link className="lnk" href="/wardrobe">Back to wardrobe</Link></div>
    {!items.length ? <Empty title="Nothing to count yet" text="Add your own clothes first. Then this page tells you what you have, what you never wear and what is missing."><Link className="btn" href="/wardrobe/add">Add clothes</Link></Empty> : <div className="grid gap-12"><Check items={items} /><Numbers items={items} /></div>}</div>;
}
/** For the moment in a shop: a photo, or a type and a colour, against what is already at home. */
function Check({ items }: { items: Item[] }) {
  const [w, setW] = useState<Wanted | null>(null), [busy, setBusy] = useState(""), [pic, setPic] = useState(""), v: Wanted = w ?? { category: "tops", subcategory: "T-shirt", colour: null }, set = (p: Partial<Wanted>) => setW({ ...v, ...p });
  const found = useMemo(() => (w ? lookFor(items, w) : []), [items, w]), same = found.filter(f => f.level === "same"), what = `${v.colour ? family(v.colour) + " " : ""}${v.subcategory.toLowerCase()}`;
  const photo = async (f: File) => {
    setBusy("Looking at the photo");
    try {
      const src = prepare(await decode(f), 0, FULL); let mask = null; if (!hasAlpha(src)) mask = await findSubject(src, { gaps: true, onLoad: p => setBusy(p < 1 ? `Getting the cutout tool, ${Math.round(p * 100)}%. This happens once.` : "Looking at the photo") });
      let cut = mask ? applyMask(src, mask) : src; if (coverage(cut) < 0.03) cut = src; const out = trim(cut), s = await suggest(out, mask ? around(src, mask) : undefined).catch(() => null), c = coloursOf(out)[0] ?? null;
      setPic(out.toDataURL("image/webp", 0.8)); setW(s ? { category: s.category, subcategory: s.subcategory, colour: c } : { ...v, colour: c });
    } catch (e) { toast(e); } setBusy("");
  };
  return <section className="panel grid gap-6"><div><h2>Do I already have it?</h2><p className="mid mt-2 max-w-[62ch]">Take a photo of something in a shop, or choose its type and colour. The photo is checked on this device and is not saved.</p></div>
    <div className="flex flex-wrap gap-4 items-end">{pic && <span className="tile size-24"><img src={pic} alt="The piece you are checking" /></span>}<label className="btn focus-within:outline-2 outline-[var(--accent)] outline-offset-4">{busy ? "Checking" : "Check a photo"}<input className="sr-only" type="file" accept="image/*" disabled={!!busy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) photo(f); }} /></label>
      <label className="field">Kind<select value={v.category} onChange={e => { const c = e.target.value as Category; set({ category: c, subcategory: Object.keys(TYPES[c])[0] }); }}>{Object.entries(CATEGORY_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label className="field">Type<select value={v.subcategory} onChange={e => set({ subcategory: e.target.value })}>{Object.keys(TYPES[v.category]).map(k => <option key={k}>{k}</option>)}</select></label>
      <label className="field">Pattern<select value={v.pattern ?? ""} onChange={e => set({ pattern: e.target.value || undefined })}><option value="">Any</option>{PATTERNS.map(k => <option key={k}>{k}</option>)}</select></label>
      <div className="field"><span>Colour</span><span className="flex items-center gap-2"><input type="color" aria-label="Colour" value={v.colour ?? "#808080"} onChange={e => set({ colour: e.target.value })} />{v.colour ? <button className="lnk text-sm" onClick={() => set({ colour: null })}>Any colour</button> : <span className="mid text-sm font-normal">Any</span>}</span></div>
      {!w && <button className="btn line" onClick={() => setW(v)}>Check</button>}</div>
    {busy && <p role="status">{busy}</p>}
    {w && !busy && <div className="grid gap-5" role="status"><h3 className="text-2xl">{same.length ? `Yes. You own ${same.length === 1 ? "this" : `${same.length} like this`}.` : found.length ? `Not exactly, but you own something close to a ${what}.` : `No. You do not own a ${what}.`}</h3>{found.length > 0 && <Row items={found.slice(0, 12).map(f => f.item)} note={i => `${found.find(f => f.item.id === i.id)!.why}. ${STATE[i.laundry]}${i.away_note ? `: ${i.away_note}` : ""}.`} />}</div>}</section>;
}
function Numbers({ items }: { items: Item[] }) {
  const n = useMemo(() => insights(items), [items]), most = Math.max(1, ...n.colours.map(c => c.n));
  return <>
    <section className="grid gap-5"><h2>What your clothes cover</h2><ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-5">{n.days.map(d => <li key={d.name} className="border-t border-[var(--line)] pt-3"><span className="font-semibold block">{d.name}</span><span className={d.ok && !d.missing.length ? "mid" : ""}>{!d.ok ? `Missing: ${said(d.missing) || "a full outfit"}.` : d.missing.length ? d.missing[0] : "Covered."}</span>{d.ok && <Link className="lnk block" href={`/closet?wear=${d.ids.join(",")}`}>See an outfit</Link>}</li>)}</ul></section>
    <section className="grid md:grid-cols-2 gap-x-14 gap-y-10"><div><h2 className="mb-4">{n.total} pieces</h2><dl className="grid grid-cols-[1fr_auto] gap-y-2 max-w-sm">{n.kinds.map(k => <div key={k.category} className="contents"><dt>{CATEGORY_NAMES[k.category]}</dt><dd>{k.n}</dd></div>)}</dl>{n.priced > 0 ? <p className="mid mt-4">{money(n.value)} spent on the {n.priced} {n.priced === 1 ? "piece" : "pieces"} with a price.</p> : <p className="mid mt-4">Add prices to your pieces to see what each wear costs.</p>}</div>
      <div><h2 className="mb-4">Colours</h2><ul className="grid gap-2">{n.colours.slice(0, 8).map(c => <li key={c.name} className="grid grid-cols-[80px_1fr_28px] items-center gap-3"><span className="capitalize">{c.name}</span><span className="h-4 border border-[var(--line)]" style={{ width: `${(c.n / most) * 100}%`, background: c.hex }} /><span className="text-right">{c.n}</span></li>)}</ul></div></section>
    {n.away.length > 0 && <section><h2 className="mb-4">Not with you</h2><p className="mid mb-4">These stay out of outfits and trips until you mark them as back.</p><Row items={n.away} note={i => i.away_note || "No note"} /></section>}
    {n.idle.length > 0 && <section><h2 className="mb-4">Hardly worn</h2><Row items={n.idle.slice(0, 12)} note={i => (i.last_worn ? "Not worn for half a year" : "Never worn")} /></section>}
    {n.most.length > 0 && <section><h2 className="mb-4">Worn most</h2><Row items={n.most} note={i => `${i.wear_count} ${i.wear_count === 1 ? "time" : "times"}${i.price ? `, ${money(Number(i.price) / i.wear_count)} each time` : ""}`} /></section>}</>;
}
