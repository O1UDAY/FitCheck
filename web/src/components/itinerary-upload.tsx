"use client";
import { useState } from "react";
import { api, nice } from "@/lib/client";
import { fileText } from "@/lib/trips/file";
import { likeliest, readItinerary, seasonAt, type Draft } from "@/lib/trips/read";
import { inOrder } from "@/lib/trips/itinerary";
import type { Occasion, Place, Stop } from "@/lib/trips/types";
import { shift } from "@/lib/trips/weather";
import { newId } from "./activity";
type Got = { name: string; stops: Stop[]; occasions: Occasion[] };
/** Looks each name up on the map. A name counts only when the map has a town with exactly that name. */
async function locate(d: Draft, text: string): Promise<{ place: Place; day: number }[]> {
  const score = new Map<string, number>(); for (const p of d.places) score.set(p.name, (score.get(p.name) ?? 0) + (p.strong ? 3 : 1)); const names = [...score].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([n]) => n), key = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const hits = new Map<string, (Place & { pop?: number })[]>(); await Promise.all(names.map(async n => { const r = await api<{ places: (Place & { pop?: number })[] }>(`places?q=${encodeURIComponent(n)}`); hits.set(n, r.places.filter(p => key(p.name) === key(n) || key(p.name) === key(`New ${n}`))); }));
  const votes = new Map<string, number>(); for (const [n, l] of hits) if (l[0]) votes.set(l[0].country, (votes.get(l[0].country) ?? 0) + (score.get(n) ?? 1)); const home = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0], out: { place: Place; day: number }[] = [];
  for (const p of [...d.places].sort((a, b) => a.day - b.day)) { const l = hits.get(p.name) ?? [], best = likeliest(l, text, d.items, home); if (!best || key(best.name) === key(best.country) || (!p.strong && (score.get(p.name) ?? 0) < 2 && (best.pop ?? 0) < 20000)) continue; const { pop, ...place } = best; void pop; const was = out.at(-1); if (was && was.place.lat === place.lat && was.place.lon === place.lon) continue; if (was && was.day === p.day) { if (p.strong) out[out.length - 1] = { place, day: p.day }; continue; } out.push({ place, day: p.day }); }
  return out;
}
export function ItineraryUpload({ onRead }: { onRead: (g: Got) => void }) {
  const [text, setText] = useState(""), [open, setOpen] = useState(false), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [draft, setDraft] = useState<Draft | null>(null), [first, setFirst] = useState(""), [done, setDone] = useState<string[]>([]);
  const fill = async (d: Draft, start: string, from: string) => {
    setBusy("Finding the places on the map"); setErr(""); setDraft(null);
    try {
      const at = await locate(d, from), notes: string[] = [], end = shift(start, Math.max(1, d.days) - 1), dayOf = (n: number) => shift(start, n - 1), stops: Stop[] = at.map((a, i) => ({ place: a.place, from: i ? dayOf(a.day) : start, to: at[i + 1] ? dayOf(at[i + 1].day) : end })).filter(s => s.to >= s.from).slice(0, 8);
      const occasions: Occasion[] = d.items.map(i => ({ id: newId(), date: dayOf(i.day), daypart: i.part, activity: i.activity, dress: null, title: i.text, start: i.start, end: i.end })); for (let n = 1; n <= d.days; n++) if (!d.items.some(i => i.day === n)) occasions.push({ id: newId(), date: dayOf(n), daypart: "day", activity: n === 1 ? "travel" : "sightseeing", dress: null });
      if (stops.length) { const s = [...new Set(stops.map(x => `${seasonAt(x.from, x.place.lat, x.place.country)} in ${[x.place.name, x.place.region].filter(Boolean).join(", ")}`))]; notes.push(`${nice(start)} to ${nice(end)}. ${s.join("; ").replace(/^./, c => c.toUpperCase())}.`, `${stops.length === 1 ? "1 place" : `${stops.length} places`} and ${d.items.length} ${d.items.length === 1 ? "activity" : "activities"} read. Check them below, because wording differs between itineraries.`); } else notes.push(`The dates were read, ${nice(start)} to ${nice(end)}, but no town was recognised. Add the destination below and the activities stay with their days.`);
      setDone(notes); onRead({ name: d.name || (stops[0] ? `Trip to ${stops[0].place.name}` : ""), stops, occasions: inOrder(occasions).slice(0, 120) });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(""); }
  };
  const read = (t: string) => { setDone([]); const now = new Date(), d = readItinerary(t, new Date(now.getTime() - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)); if (!d.days && !d.items.length) { setErr("No dates or numbered days were found. Write them like “12 January” or “Day 1”, then try again."); return; } if (!d.dated) { setDraft({ ...d, days: Math.max(1, d.days) }); return; } if (d.last && d.last > shift(d.first!, 59)) { setErr("The dates in this text are more than two months apart, so it may hold more than one trip. Paste one trip at a time."); return; } void fill(d, d.first!, t); };
  const file = async (f: File) => { setErr(""); setDone([]); setBusy("Reading the file"); try { if (f.size > 15e6) throw new Error("This file is over 15 MB. Paste the text instead."); const t = await fileText(f.name, new Uint8Array(await f.arrayBuffer())); setText(t.trim()); setBusy(""); read(t); } catch (e) { setErr((e as Error).message); setOpen(true); setBusy(""); } };
  return <section className="panel grid gap-4" aria-label="Upload your itinerary" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) file(f); }}>
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h2>Have an itinerary?</h2><p className="mid max-w-[62ch] mt-2">Upload it and the dates, places, activities and season are filled in for you. PDF, Word, calendar and text files work. The file is read in your browser and is not uploaded. Only the town names are looked up.</p></div>
      <div className="flex flex-wrap gap-x-5 gap-y-2 items-center"><label className="btn">{busy || "Upload itinerary"}<input type="file" className="sr-only" accept=".pdf,.docx,.ics,.txt,.md,.csv,.html,.htm,text/*,application/pdf" disabled={!!busy} onChange={e => { const f = e.target.files?.[0]; if (f) file(f); e.target.value = ""; }} /></label><button type="button" className="lnk" aria-expanded={open} onClick={() => setOpen(!open)}>Paste the text</button></div></div>
    {open && <div className="grid gap-3"><label className="field">Itinerary text<textarea rows={8} value={text} onChange={e => setText(e.target.value)} placeholder={"12 January: Fly to Jaipur, 9:30 am\nAfternoon: Amber Fort\n8 pm: Rooftop dinner"} /></label><button type="button" className="btn line justify-self-start" disabled={!text.trim() || !!busy} onClick={() => { setErr(""); read(text); }}>Read this text</button></div>}
    {draft && <div className="flex flex-wrap gap-4 items-end border-t border-[var(--line)] pt-4"><label className="field">It says Day 1 to Day {draft.days} but no dates. When is Day 1?<input type="date" value={first} onChange={e => setFirst(e.target.value)} /></label><button type="button" className="btn" disabled={!first} onClick={() => fill(draft, first, text)}>Use this date</button></div>}
    {err && <p className="err" role="alert">{err}</p>}{done.length > 0 && <div role="status" className="border-t border-[var(--line)] pt-4">{done.map((n, i) => <p key={i} className={i ? "mid" : "font-semibold text-lg"}>{n}</p>)}</div>}</section>;
}
