"use client";
import { useState } from "react";
import { mutate } from "swr";
import { api, today, useApi } from "@/lib/client";
import type { TasteInfo } from "@/lib/server/taste";
import { shadeName } from "@/lib/style/ideas";
import { PHOTO_COUNT } from "@/lib/style/people";
import { learned } from "@/lib/style/taste";
import { seasonOn } from "@/lib/style/trends";
import { Modal, toast } from "./ui";
export const useTaste = () => useApi<TasteInfo>("taste");
/** Remembers a choice. Losing one does no harm, so it never gets in the way. */
export const noteChoice = (c: { no: string[] } | { took: number }) => { api("taste", "POST", c).catch(() => {}); };
export const relearn = () => mutate("taste");
const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l.at(-1)}` : l[0]);
export function TastePanel() {
  const { data } = useTaste(), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), season = seasonOn(today()); if (!data) return null;
  const { likes, skips } = learned(data.taste), n = data.taste.n, run = async (f: () => Promise<unknown>, msg: string) => { setBusy(true); try { await f(); await relearn(); setAsk(false); toast(msg); } catch (e) { toast(e); } setBusy(false); };
  return <section className="panel grid gap-3" aria-label="Your taste"><h2>Your taste</h2>
    <p>FitCheck learns from the outfits you wear, plan, save and put together yourself in trips, your wishlist, and what you turn down. It uses that to order your outfits and the new pieces in Ideas.</p>
    {!n ? <p>It has not learned anything yet. Press Wear this or Not this one in your planner to start.</p> : <><p>Learned from {n} {n === 1 ? "choice" : "choices"}.{n < 20 ? " It gets clearer after 20 to 30." : ""}</p>{likes.length > 0 && <p><b className="font-semibold">You often choose</b> {and(likes)}.</p>}{skips.length > 0 && <p><b className="font-semibold">You rarely choose</b> {and(skips)}.</p>}</>}
    {data.first.of >= 5 && <p>You took the first suggestion {data.first.hit} of the last {data.first.of} times.</p>}
    {data.refused.length > 0 && <details><summary className="cursor-pointer min-h-11 content-center">Pieces you turned down ({data.refused.length})</summary><ul className="grid gap-1">{data.refused.map(p => { const name = `${shadeName(p.colour)} ${p.subcategory === "T-shirt" ? p.subcategory : p.subcategory.toLowerCase()}`; return <li key={p.subcategory + p.colour} className="flex justify-between gap-4 items-center border-t border-[var(--line)]"><span>{name}</span><button className="lnk" disabled={busy} aria-label={`Suggest ${name} again`} onClick={() => run(() => api(`taste?${new URLSearchParams(p)}`, "DELETE"), `${name} can be suggested again.`)}>Suggest again</button></li>; })}</ul></details>}
    <p>It also knows which colours, clothes and accessories people wear together, counted from photos of {PHOTO_COUNT.toLocaleString("en-GB")} real outfits.</p>
    <label className="chk"><input type="checkbox" checked={data.people.sharing} disabled={busy} onChange={e => { const on = e.target.checked; run(() => api("profile", "PATCH", { share_taste: on }), on ? "You are sharing what you wear together." : "You are no longer sharing."); }} />Help everyone here get better suggestions</label>
    <p className="mid text-sm">When this is on, FitCheck counts which of your colours, clothes and accessories you wear together, as numbers only. Nobody sees your photos, name, outfits or wardrobe. It starts once {data.people.needed} people have joined, and a pair counts only when 3 of them wear it. {data.people.joined === 1 ? "1 person has" : `${data.people.joined} people have`} joined.</p>
    {season && <p className="mid text-sm">Fashion for {season.name} counts a little too: {and(season.trends.map(t => t.name))}. Put together on {new Date(season.checked + "T12:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })} from {season.sources.map((s, i) => <span key={s.url}>{i ? (i === season.sources.length - 1 ? " and " : ", ") : ""}<a className="underline" href={s.url} target="_blank" rel="noreferrer">{s.name}</a></span>)}.</p>}
    {(n > 0 || data.first.of > 0) && <button className="lnk justify-self-start" onClick={() => setAsk(true)}>Forget what you learned</button>}
    <Modal open={ask} onClose={() => setAsk(false)} title="Start again with your taste?" width={480}><div className="grid gap-5"><p>FitCheck forgets every choice it learned from, and this cannot be undone. Your clothes, outfits, plans and wishlist stay.</p><div className="flex gap-4"><button className="btn" disabled={busy} onClick={() => run(() => api("taste", "DELETE"), "Your taste is reset.")}>Forget it all</button><button className="lnk" onClick={() => setAsk(false)}>Keep it</button></div></div></Modal></section>;
}
