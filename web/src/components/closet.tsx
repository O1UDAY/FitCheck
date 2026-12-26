"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { mutate } from "swr";
import type { Who } from "@/lib/body/load";
import { layersFor, partsTaken, readPhoto, type SavedPhoto } from "@/lib/body/cut";
import { canShow, wear } from "@/lib/body/wear";
import { api, useApi } from "@/lib/client";
import { CATEGORY_NAMES, slotOf, type Category, type Item } from "@/lib/items";
import { hasWebGL } from "./three/kit";
import type { Figure, Layers } from "./three/person";
import { coverOf, type Light, LIGHTS, Stage } from "./three/stage";
import { Z } from "@/lib/figure";
import { useStable } from "@/lib/stable";
import { choose, chosen, parts as partsOf, type Look } from "@/lib/body/chosen";
import { Empty, Garment, Pick, Problem, Skeletons, toast, useHistory, useUndoKeys } from "./ui";
type Model = Who | "you";
const SKINS = ["#e6b99c", "#c98f6c", "#6d4431"], HAIR = [["#17110e", "Black"], ["#3b2417", "Brown"], ["#8a6238", "Fair"], ["#8d8a86", "Grey"]] as const, TABS: Category[] = ["tops", "bottoms", "footwear", "accessories"];
export function Closet() {
  const { data, error, mutate } = useApi<{ items: Item[] }>("items"), photos = useApi<{ photos: SavedPhoto[] }>("photos"), qs = useSearchParams();
  if (error) return <div className="page"><Problem error={error} retry={() => mutate()} /></div>; if (!data || (!photos.data && !photos.error)) return <div className="page"><Skeletons n={3} h={420} /></div>;
  const items = data.items.filter(i => i.category !== "basics");
  if (!items.length) return <div className="page"><h1 className="mb-8">3D studio</h1><Empty title="Nothing to wear yet" text="Add clothes and they appear beside the figure, ready to put on."><Link className="btn" href="/wardrobe/add">Add clothes</Link></Empty></div>;
  return <Studio items={items} photos={(photos.data?.photos ?? []).filter(p => p.pose && p.view === "front")} start={(qs.get("wear") ?? "").split(",").filter(id => items.some(i => i.id === id))} />;
}
/** A first outfit from the user's own clothes, so the studio never opens on an undressed figure. */
function opening(items: Item[]) { const by = (s: string[], not: string[] = []) => items.find(i => s.includes(slotOf(i)) && canShow(i) && !not.includes(i.subcategory)); return [by(["base"]) ?? by(["shirt"]) ?? by(["mid"]), by(["bottom"], ["Shorts"]) ?? by(["bottom"]), by(["shoes"])].filter(Boolean).map(i => i!.id); }
function Studio({ items, photos, start }: { items: Item[]; photos: SavedPhoto[]; start: string[] }) {
  const h = useHistory<string[]>(start.length ? start : opening(items)), on = h.now, [model, setModel] = useState<Model>(() => chosen().who), [look, setLook] = useState<Look>(() => chosen().look), [light, setLight] = useState<Light>("Studio"), [tab, setTab] = useState<Category>("tops"), [find, setFind] = useState(""), [gl] = useState(hasWebGL), [parts, setParts] = useState<Awaited<ReturnType<typeof readPhoto>> | null>(null), [photoId, setPhotoId] = useState(photos[0]?.id ?? ""), [busy, setBusy] = useState(""), [saving, setSaving] = useState(false), shot = useRef<(() => string) | null>(null);
  useUndoKeys(h.undo, h.redo); useEffect(() => { if (model !== "you") choose({ who: model, look }); }, [model, look]);
  const worn = on.flatMap(id => items.filter(i => i.id === id)), body: Who = model === "woman" ? "woman" : "man", w = wear(worn, body, model === "you"), photo = photos.find(p => p.id === photoId) ?? photos[0];
  useEffect(() => { if (model !== "you" || !photo) return; let live = true; readPhoto(photo).then(p => { if (live) { setParts(p); setBusy(""); } }, e => { if (live) { setBusy(""); toast(e); setModel("man"); } }); return () => { live = false; }; }, [model, photo]);
  const got = model === "you" ? parts : null, layers = useStable<Layers | null>([got, partsTaken(worn)], () => (got ? layersFor(got, worn) : null)), who = partsOf({ who: body, look });
  const figure = useStable<Figure>([JSON.stringify([who, w.clothes, w.extras]), layers], () => ({ ...who, clothes: w.clothes, extras: w.extras, photo: layers }));
  const put = (i: Item) => { const s = slotOf(i); h.set(o => o.includes(i.id) ? o.filter(x => x !== i.id) : [...o.filter(x => { const y = items.find(z => z.id === x); return y && (slotOf(y) !== s || s === "jewellery"); }), i.id]); };
  const change = (m: Model) => { if (m === "you" && !photo) return; if (m === "you" && !parts) setBusy("Reading your photo"); setModel(m); };
  const save = async () => { setSaving(true); try { const f = new FormData(), cover = await coverOf(shot); if (cover) f.set("cover", cover); f.set("data", JSON.stringify({ name: (worn.slice(0, 2).map(i => i.name).join(" with ") || "Studio outfit").slice(0, 80), tags: [], mode: "fitting", photo_id: model === "you" ? photo?.id : null, items: worn.map((i, z) => ({ id: i.id, z: Z[slotOf(i)] + z / 100 | 0, transform: {} })) })); await api("outfits", "POST", f); mutate("outfits"); toast("Outfit saved. It is in Lookbooks."); } catch (e) { toast(e as Error); } finally { setSaving(false); } };
  const picture = () => { const u = shot.current?.(); if (!u) return; const a = document.createElement("a"); a.href = u; a.download = "toile-outfit.png"; a.click(); };
  const lit = LIGHTS[light], q = find.trim().toLowerCase(), shown = items.filter(i => (q ? `${i.name} ${i.subcategory} ${i.brand} ${i.fabric}`.toLowerCase().includes(q) : i.category === tab));
  return <div className="room3d" style={{ "--back": lit.back } as React.CSSProperties}>
    <Stage figure={model !== "you" || layers ? figure : null} worn={worn} model={model} light={light} busy={busy} shotRef={shot} front={model === "you"} tools={<><button aria-label="Undo" disabled={!h.canUndo} onClick={h.undo}>Undo</button><button aria-label="Redo" disabled={!h.canRedo} onClick={h.redo}>Redo</button></>} />
    <div className="st-bar"><h1>3D studio</h1><Pick label="Who wears it" all={["man", "woman", ...(photo ? ["you"] : [])] as Model[]} value={model} names={{ man: "Man", woman: "Woman", you: "You" }} onChange={change} />{!photo && <Link className="lnk text-[14.5px]" href="/fitting">Add your photo</Link>}</div>
    <aside className="st-side" aria-label="Your clothes">
      <div className="flex items-center justify-between gap-3"><h2>Your clothes</h2><span className="mid text-[14.5px]">{items.length} pieces</span></div>
      <input type="search" className="inp" placeholder="Search your clothes" aria-label="Search your clothes" value={find} onChange={e => setFind(e.target.value)} />
      {!q && <Pick label="Kind of clothes" all={TABS} value={tab} names={CATEGORY_NAMES as Record<Category, string>} onChange={setTab} />}
      <ul className="st-rack">{shown.map(i => { const is = on.includes(i.id); return <li key={i.id}><button aria-pressed={is} onClick={() => put(i)} disabled={!canShow(i)} title={canShow(i) ? undefined : "This kind of piece cannot be shown in 3D yet"}><Garment item={i} className="!grid h-[118px]" /><span className="block mt-1.5 leading-tight">{i.name}</span><span className="mid text-[13px]">{is ? "On. Press to take off" : canShow(i) ? i.subcategory : "Not shown in 3D"}</span></button></li>; })}</ul>
      {!shown.length && <p className="mid">{q ? "No piece matches that." : "Nothing here yet."} <Link className="lnk" href="/wardrobe/add">Add clothes</Link></p>}
      <section aria-label="Wearing now"><h3 className="mb-2">Wearing now</h3>{worn.length ? <ul className="st-now">{worn.map(i => <li key={i.id}><span>{i.name}</span><button className="lnk text-[14px]" aria-label={`Take off ${i.name}`} onClick={() => put(i)}>Take off</button></li>)}</ul> : <p className="mid">{model === "you" ? "The clothes in your photo." : "Nothing. Choose a piece above."}</p>}</section>
      <div className="grid grid-cols-2 gap-2"><button className="btn" disabled={!worn.length || saving} onClick={save}>{saving ? "Saving" : "Save outfit"}</button><button className="btn line" disabled={!gl} onClick={picture}>Download picture</button></div>
      <details><summary>Light and figure</summary><div className="grid gap-4 pt-3"><Pick label="Lighting" all={Object.keys(LIGHTS) as Light[]} value={light} onChange={setLight} />
        {model !== "you" ? <div className="flex flex-wrap gap-5"><fieldset className="flex gap-2"><legend className="mb-1">Skin</legend>{SKINS.map((c, n) => <button key={c} className="st-dot" style={{ background: c }} aria-label={`Skin tone ${n + 1}`} aria-pressed={look.skin === n} onClick={() => setLook({ ...look, skin: n })} />)}</fieldset><fieldset className="flex gap-2"><legend className="mb-1">Hair</legend>{HAIR.map(([c, n]) => <button key={c} className="st-dot" style={{ background: c }} aria-label={`${n} hair`} aria-pressed={look.shade === c} onClick={() => setLook({ ...look, shade: c })} />)}<button className="lnk text-[14px]" onClick={() => setLook({ ...look, hair: 1 - look.hair })}>Other cut</button></fieldset></div> : photos.length > 1 && <label>Photo<select value={photo?.id} onChange={e => { setParts(null); setBusy("Reading your photo"); setPhotoId(e.target.value); }}>{photos.map((p, n) => <option key={p.id} value={p.id}>Photo {n + 1}</option>)}</select></label>}</div></details>
      <p className="mid text-[13.5px]">{model === "you" ? "Your own photo, with 3D clothes set to your stance. It shows the front only. " : ""}The cut comes from the type of garment and the colour from your piece. It shows a look, not your exact size.{model === "you" && <> <Link className="lnk" href={`/builder?items=${on.join(",")}`}>Use your own garment photos instead</Link></>}</p>
    </aside></div>;
}
