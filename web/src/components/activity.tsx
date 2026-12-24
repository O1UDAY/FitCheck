"use client";
import { useEffect, useState } from "react";
import { api, nice } from "@/lib/client";
import { activityOf, ITINERARY, partAt } from "@/lib/trips/itinerary";
import type { Occasion, Part, Place, Setting } from "@/lib/trips/types";
import { Modal, toast } from "./ui";
export const DRESS = ["Very casual", "Casual", "Smart casual", "Smart", "Formal"];
export const SLOTS: Part[] = ["morning", "afternoon", "evening", "night"];
export const newId = () => `a${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const nameOf = (o: Occasion) => o.title || activityOf(o.activity).label;
export const timeOf = (o: Occasion) => (o.start ? `${o.start}${o.end ? ` to ${o.end}` : ""}` : ITINERARY.parts[o.daypart].label);
export const blank = (date: string, daypart: Part): Occasion => ({ id: newId(), date, daypart, activity: daypart === "evening" ? "dinner" : daypart === "night" ? "nightlife" : "sightseeing", dress: null });
const TERMS = { indoor: "Indoors", outdoor: "Outdoors", mixed: "Both" };
/** Adds or changes one activity. It is used in the trip form and in the calendar. */
export function ActivityEditor({ value, isNew, days, townOf, onSave, onRemove, onClose }: { value: Occasion | null; isNew: boolean; days: string[]; townOf: (d: string) => string; onSave: (o: Occasion) => void; onRemove: (o: Occasion) => void; onClose: () => void }) {
  return <Modal open={!!value} onClose={onClose} title={isNew ? "Add an activity" : "Edit activity"} width={640}>{value && <Editor key={value.id} {...{ value, isNew, days, townOf, onSave, onRemove }} />}</Modal>;
}
function Editor({ value, isNew, days, townOf, onSave, onRemove }: { value: Occasion; isNew: boolean; days: string[]; townOf: (d: string) => string; onSave: (o: Occasion) => void; onRemove: (o: Occasion) => void }) {
  const [o, setO] = useState(value), [other, setOther] = useState(false), set = (p: Partial<Occasion>) => setO(v => ({ ...v, ...p })), a = activityOf(o.activity), town = townOf(o.date);
  const num = (k: "walkKm" | "effort") => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set({ [k]: e.target.value === "" ? null : +e.target.value });
  return <form className="grid gap-5" onSubmit={e => { e.preventDefault(); e.stopPropagation(); onSave({ ...o, title: o.title?.trim() || undefined }); }}>
    <div className="grid sm:grid-cols-2 gap-4"><label className="field">Activity<select value={o.activity} onChange={e => set({ activity: e.target.value, cover: null, indoor: null, walkKm: null, effort: null, transport: null })}>{Object.entries(ITINERARY.activities).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></label>
      <label className="field">Your name for it, optional<input maxLength={80} value={o.title ?? ""} placeholder={a.label} onChange={e => set({ title: e.target.value })} /></label>
      <label className="field">Day<select value={o.date} onChange={e => set({ date: e.target.value })}>{days.map(d => <option key={d} value={d}>{nice(d)}</option>)}</select></label>
      <label className="field">Time of day<select value={o.daypart} onChange={e => set({ daypart: e.target.value as Part, start: null, end: null })}>{([...SLOTS, "day"] as Part[]).map(p => <option key={p} value={p}>{ITINERARY.parts[p].label}</option>)}</select></label>
      <label className="field">Starts, optional<input type="time" value={o.start ?? ""} onChange={e => set(e.target.value ? { start: e.target.value, daypart: partAt(e.target.value) } : { start: null, end: null })} /></label><label className="field">Ends, optional<input type="time" value={o.end ?? ""} disabled={!o.start} onChange={e => set({ end: e.target.value || null })} /></label></div>
    <label className="field">Dress code<select value={o.dress ?? ""} onChange={e => set({ dress: e.target.value ? +e.target.value : null })}><option value="">Usual for this activity</option>{DRESS.map((d, i) => <option key={d} value={i + 1}>{d}</option>)}</select></label>
    {o.activity === "travel" && <label className="field">Travelling by<select value={o.transport ?? ""} onChange={e => set({ transport: e.target.value || null })}><option value="">Not decided</option>{Object.entries(ITINERARY.transport).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
    <div className="field"><span>Where</span>{other ? <><PlaceSearch label="Search a place nearby" onPick={place => { set({ place }); setOther(false); }} /><button type="button" className="lnk justify-self-start" onClick={() => setOther(false)}>Cancel</button></> : <span className="font-normal flex flex-wrap gap-x-4 items-center">{o.place ? `${o.place.name}, ${o.place.region || o.place.country}` : town}<button type="button" className="lnk" onClick={() => setOther(true)}>Somewhere else</button>{o.place && <button type="button" className="lnk" onClick={() => set({ place: null })}>Back to {town}</button>}</span>}<small>The weather is read for this place.</small></div>
    <details><summary className="lnk list-item">More details</summary><div className="grid sm:grid-cols-2 gap-4 mt-3"><label className="field">Indoors or outdoors<select value={o.indoor ?? ""} onChange={e => set({ indoor: (e.target.value || null) as Setting | null })}><option value="">Usual: {TERMS[a.indoor].toLowerCase()}</option>{Object.entries(TERMS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="field">Walking in km<input type="number" min={0} max={60} step={0.5} value={o.walkKm ?? ""} placeholder={`Usual: ${a.walk}`} onChange={num("walkKm")} /></label>
      <label className="field">Effort<select value={o.effort ?? ""} onChange={num("effort")}><option value="">Usual: {["none", "light", "hard", "very hard"][a.effort]}</option>{["None", "Light", "Hard", "Very hard"].map((x, i) => <option key={x} value={i}>{x}</option>)}</select></label>
      <label className="chk self-end"><input type="checkbox" checked={o.cover ?? !!a.cover} onChange={e => set({ cover: e.target.checked })} />Knees must be covered</label></div></details>
    {a.note && <p className="mid text-[15px]">{a.note}</p>}
    <div className="flex flex-wrap gap-5 items-center"><button className="btn">{isNew ? "Add activity" : "Save activity"}</button>{!isNew && <button type="button" className="lnk err" onClick={() => onRemove(value)}>Remove activity</button>}</div></form>;
}
export function PlaceSearch({ onPick, label }: { onPick: (p: Place) => void; label: string }) {
  const [q, setQ] = useState(""), [res, setRes] = useState<Place[] | null>(null), [msg, setMsg] = useState("");
  useEffect(() => { if (q.trim().length < 2) return; let on = true; const t = setTimeout(async () => { try { const r = await api<{ places: Place[] }>(`places?q=${encodeURIComponent(q.trim())}`); if (on) { setRes(r.places); setMsg(r.places.length ? "" : "No place with that name. Check the spelling."); } } catch (e) { if (on) { setRes(null); setMsg((e as Error).message); toast(e); } } }, 350); return () => { on = false; clearTimeout(t); }; }, [q]);
  return <div className="max-w-[520px]"><label className="field">{label}<input type="search" value={q} autoComplete="off" placeholder="Search a town or city" onChange={e => { setQ(e.target.value); setRes(null); setMsg(""); }} /></label>{q.trim().length > 1 && <div role="status">{res?.length ? <ul className="mt-2 border border-[var(--line)] divide-y divide-[var(--line)]">{res.map((p, i) => <li key={i}><button type="button" className="w-full text-left p-3 hover:bg-[var(--tile)]" onClick={() => onPick(p)}><b className="font-semibold">{p.name}</b> <span className="mid">{[p.region, p.country].filter(Boolean).join(", ")}{p.elevation != null && `, ${Math.round(p.elevation)} m`}</span></button></li>)}</ul> : <p className="mt-2 mid">{msg || "Searching"}</p>}</div>}</div>;
}
