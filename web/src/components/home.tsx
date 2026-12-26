"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { api, nice, useApi } from "@/lib/client";
import type { Item } from "@/lib/items";
import { generate } from "@/lib/style/score";
import { AddPhoto } from "./dressed";
import { Mixer } from "./mixer";
import type { Me } from "./account";
import { Empty, Garment, Pick, Problem, Skeletons, toast } from "./ui";
/** Roughly how the day feels, in °C, so the suggestion fits without asking for a location. */
const FEELS = { Cold: 4, Mild: 15, Warm: 27 }, kept = () => { try { const v = localStorage.getItem("outside"); return v && v in FEELS ? (v as keyof typeof FEELS) : "Mild"; } catch { return "Mild" as const; } };
type TripLite = { id: string; name: string; status: string | null; input: { stops: { from: string; to: string; place: { name: string } }[] } };
export function Home() {
  const { data, error, mutate } = useApi<{ items: Item[] }>("items"), me = useApi<Me>("profile").data, trips = useApi<{ trips: TripLite[] }>("trips").data?.trips, [n, setN] = useState(0), [out, setOut] = useState<keyof typeof FEELS>(kept), [mix, setMix] = useState<string[] | null>(null);
  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const looks = useMemo(() => generate(items, { feels: FEELS[out], facts: {}, activity: "sightseeing", sensitivity: me?.profile.temp_sensitivity, overrides: me?.profile.rules, styles: me?.profile.styles, colours: me?.profile.colours }, { limit: 12 }).outfits, [items, me, out]);
  if (error) return <div className="page"><Problem error={error} retry={() => mutate()} /></div>; if (!data) return <div className="page"><Skeletons n={4} h={360} /></div>;
  if (!items.length) return <div className="page"><h1 className="mb-8">{me?.user.name ? `Welcome, ${me.user.name}` : "Welcome"}</h1><Empty title="Hang the first piece" text="Add photos of what you own. After a top, a bottom and a pair of shoes, outfits appear here."><Link className="btn" href="/wardrobe/add">Add clothes</Link></Empty></div>;
  const look = looks[n % Math.max(1, looks.length)], have = (["tops", "bottoms", "footwear"] as const).map(c => items.find(i => i.category === c && i.laundry === "clean")), missing = ["a clean top", "a clean bottom", "a clean pair of shoes"].filter((_, k) => !have[k]), own = mix?.map(id => items.find(i => i.id === id)!).filter(Boolean), on = own ?? (look ? look.ids.map(id => items.find(i => i.id === id)!) : have.filter(i => !!i)), wash = items.filter(i => i.laundry === "dirty"), today = new Date().toISOString().slice(0, 10), next = trips?.filter(t => t.input.stops.at(-1)!.to >= today).at(-1), idle = [...items].filter(i => i.category !== "basics").sort((a, b) => a.wear_count - b.wear_count || (a.last_worn ?? "").localeCompare(b.last_worn ?? "")).slice(0, 5);
  return <div className="page !pt-3 grid gap-y-10">
    <section className="hero"><h1>{look ? "Wear this today" : "Almost an outfit"}</h1>
      <div className="who"><Mixer items={items} on={on} onChange={l => setMix(l.map(i => i.id))} /></div>
      <div className="say">{own ? <p className="text-lg max-w-[34ch]">Your own mix. <button className="lnk" onClick={() => setMix(null)}>Back to the suggestion</button></p> : look ? <p className="text-lg max-w-[34ch]">{look.reasons[0]}</p> : missing.length ? <><p className="text-lg max-w-[34ch]">Add {missing.join(" and ")}, and full outfits appear here.</p><Link className="btn justify-self-start" href="/wardrobe/add">Add clothes</Link></> : <p>{out === "Cold" ? "Nothing clean is warm enough for a cold day. Add a warm layer, or check the laundry." : "None of your clean clothes suit this weather together. Try another weather, or check the laundry."}</p>}
        <Pick label="How is it outside?" all={Object.keys(FEELS) as (keyof typeof FEELS)[]} value={out} onChange={v => { setOut(v); setN(0); setMix(null); localStorage.setItem("outside", v); }} />
        {(look || own) && <div className="flex flex-wrap gap-x-4 gap-y-2 items-center"><button className="btn" onClick={async () => { try { await api("wear", "POST", { ids: on.map(i => i.id) }); await mutate(); toast("Enjoy it. All pieces are marked as worn today."); } catch (e) { toast(e); } }}>Wear this</button>{looks.length > 1 && <button className="btn line" onClick={() => { setN(n + 1); setMix(null); }}>Show another</button>}<Link className="lnk" href={`/builder?items=${on.map(i => i.id).join(",")}`}>Try it on</Link><AddPhoto items={on} /></div>}</div>
      {on.length > 0 && <div className="worn"><ul>{on.map(i => <li key={i.id}><Link className="block" href={`/wardrobe/${i.id}`}><Garment item={i} className="!grid h-[clamp(76px,14dvh,132px)]" /><span className="block mt-1.5 text-[14.5px] leading-tight">{i.name}</span></Link></li>)}</ul></div>}</section>
    <div className="grid md:grid-cols-3 gap-x-[clamp(24px,4vw,64px)] gap-y-9 border-t border-[var(--line)] pt-8">
      <section><h2 className="mb-3">{next ? next.name : "No trip planned"}</h2>{next ? <><p className="mid">{next.input.stops.map(s => s.place.name).join(", ")} from {nice(next.input.stops[0].from)}</p><Link className="lnk inline-block" href={`/trips/${next.id}`}>{next.status ? "Open packing list" : "Finish the plan"}</Link></> : <><p className="mid">Pick a place and dates, and get a bag that covers every day.</p><Link className="lnk inline-block" href="/trips">Plan a trip</Link></>}</section>
      <section><h2 className="mb-3">Waiting to be worn</h2><ul className="flex gap-2">{idle.map(i => <li key={i.id} className="flex-1 min-w-0"><Link href={`/wardrobe/${i.id}`} aria-label={`${i.name}, worn ${i.wear_count} times`}><Garment item={i} className="!grid h-24" /></Link></li>)}</ul></section>
      <section><h2 className="mb-3">Laundry</h2>{wash.length ? <><p className="mid">{wash.length} {wash.length === 1 ? "piece needs" : "pieces need"} a wash: {wash.slice(0, 4).map(i => i.name).join(", ")}{wash.length > 4 ? " and more" : ""}.</p><button className="lnk" onClick={async () => { try { await Promise.all(wash.map(i => api(`items/${i.id}`, "PATCH", { laundry: "clean" }))); mutate(); toast("Everything is clean again."); } catch (e) { toast(e); } }}>Mark all as clean</button></> : <p className="mid">Everything is clean.</p>}</section>
      <p className="mid">{items.length} pieces in the wardrobe. <Link className="lnk" href="/wardrobe">See all</Link></p><p className="mid">Unsure about buying something? <Link className="lnk" href="/wardrobe/owned">Check if you already have it</Link></p></div>
  </div>;
}
