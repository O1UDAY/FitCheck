"use client";
import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { mutate } from "swr";
import * as THREE from "three";
import type { Who } from "@/lib/body/load";
import { layersFor, readPhoto, type SavedPhoto } from "@/lib/body/cut";
import { canShow, wear } from "@/lib/body/wear";
import { api, canvas, loadImage, toBlob, useApi } from "@/lib/client";
import { CATEGORY_NAMES, slotOf, type Category, type Item } from "@/lib/items";
import { Guard, hasWebGL, lightRoom } from "./three/kit";
import { type Figure, type Layers, Person } from "./three/person";
import { Z } from "@/lib/figure";
import { choose, chosen, parts as partsOf, type Look } from "@/lib/body/chosen";
import { Dressed } from "./dressed";
import { Empty, Garment, Pick, Problem, Skeletons, toast, useHistory, useUndoKeys } from "./ui";
import { AddSamples } from "./wardrobe";
type Model = Who | "you";
const LIGHTS = { Studio: { back: "#e4e2dc", floor: "#dedbd4", key: "#fff6ea", power: 2.3, env: 0.55 }, Daylight: { back: "#d3dee6", floor: "#d6dadb", key: "#ffffff", power: 2.9, env: 0.75 }, Evening: { back: "#4a3b33", floor: "#54443a", key: "#ffc58d", power: 2.6, env: 0.3 }, Night: { back: "#1c1e24", floor: "#24262d", key: "#cfdcff", power: 2.4, env: 0.22 } } as const;
type Light = keyof typeof LIGHTS;
const SKINS = ["#e6b99c", "#c98f6c", "#6d4431"], HAIR = [["#17110e", "Black"], ["#3b2417", "Brown"], ["#8a6238", "Fair"], ["#8d8a86", "Grey"]] as const, TABS: Category[] = ["tops", "bottoms", "footwear", "accessories"];
type Control = { yaw: number; zoom: number; rise: number };
export function Closet() {
  const { data, error, mutate } = useApi<{ items: Item[] }>("items"), photos = useApi<{ photos: SavedPhoto[] }>("photos"), qs = useSearchParams();
  if (error) return <div className="page"><Problem error={error} retry={() => mutate()} /></div>; if (!data || (!photos.data && !photos.error)) return <div className="page"><Skeletons n={3} h={420} /></div>;
  const items = data.items.filter(i => i.category !== "basics");
  if (!items.length) return <div className="page"><h1 className="mb-8">3D studio</h1><Empty title="Nothing to wear yet" text="Add clothes and they appear beside the figure, ready to put on."><Link className="btn" href="/wardrobe/add">Add clothes</Link><AddSamples done={() => mutate()} /></Empty></div>;
  return <Studio items={items} photos={(photos.data?.photos ?? []).filter(p => p.pose && p.view === "front")} start={(qs.get("wear") ?? "").split(",").filter(id => items.some(i => i.id === id))} />;
}
/** A first outfit from the user's own clothes, so the studio never opens on an undressed figure. */
function opening(items: Item[]) { const by = (s: string[], not: string[] = []) => items.find(i => s.includes(slotOf(i)) && canShow(i) && !not.includes(i.subcategory)); return [by(["base"]) ?? by(["shirt"]) ?? by(["mid"]), by(["bottom"], ["Shorts"]) ?? by(["bottom"]), by(["shoes"])].filter(Boolean).map(i => i!.id); }
function Studio({ items, photos, start }: { items: Item[]; photos: SavedPhoto[]; start: string[] }) {
  const h = useHistory<string[]>(start.length ? start : opening(items)), on = h.now, [model, setModel] = useState<Model>(() => chosen().who), [look, setLook] = useState<Look>(() => chosen().look), [light, setLight] = useState<Light>("Studio"), [tab, setTab] = useState<Category>("tops"), [find, setFind] = useState(""), [gl] = useState(hasWebGL), [ready, setReady] = useState(false), [parts, setParts] = useState<Awaited<ReturnType<typeof readPhoto>> | null>(null), [photoId, setPhotoId] = useState(photos[0]?.id ?? ""), [busy, setBusy] = useState(""), [saving, setSaving] = useState(false), ctl = useRef<Control>({ yaw: 0, zoom: 1, rise: 0 }), shot = useRef<(() => string) | null>(null), fingers = useRef(new Map<number, [number, number]>());
  useUndoKeys(h.undo, h.redo); useEffect(() => { if (model !== "you") choose({ who: model, look }); }, [model, look]);
  const worn = on.flatMap(id => items.filter(i => i.id === id)), body: Who = model === "woman" ? "woman" : "man", w = wear(worn, body, model === "you"), photo = photos.find(p => p.id === photoId) ?? photos[0];
  useEffect(() => { if (model !== "you" || !photo) return; let live = true; readPhoto(photo).then(p => { if (live) { setParts(p); setBusy(""); } }, e => { if (live) { setBusy(""); toast(e); setModel("man"); } }); return () => { live = false; }; }, [model, photo]);
  const layers: Layers | null = model === "you" && parts ? layersFor(parts, worn) : null;
  const figure: Figure = { ...partsOf({ who: body, look }), clothes: w.clothes, extras: w.extras, photo: layers }, stage = useRef<HTMLDivElement>(null);
  const put = (i: Item) => { const s = slotOf(i); h.set(o => o.includes(i.id) ? o.filter(x => x !== i.id) : [...o.filter(x => { const y = items.find(z => z.id === x); return y && (slotOf(y) !== s || s === "jewellery"); }), i.id]); };
  const change = (m: Model) => { if (m === "you" && !photo) return; ctl.current = { yaw: 0, zoom: 1, rise: 0 }; if (m === "you" && !parts) setBusy("Reading your photo"); setModel(m); };
  const zoom = (k: number) => { ctl.current.zoom = Math.min(1.15, Math.max(0.34, ctl.current.zoom * k)); }, turn = (d: number) => { if (model !== "you") ctl.current.yaw += d; };
  const move = (e: React.PointerEvent) => { const f = fingers.current, was = f.get(e.pointerId); if (!was) return; const dx = e.clientX - was[0], dy = e.clientY - was[1]; if (f.size > 1) { const other = [...f].find(([k]) => k !== e.pointerId)![1], a = Math.hypot(was[0] - other[0], was[1] - other[1]), b = Math.hypot(e.clientX - other[0], e.clientY - other[1]); if (b > 1) zoom(a / b); } else { turn(dx * 0.009); ctl.current.rise = Math.min(0.75, Math.max(-0.75, ctl.current.rise + dy * 0.0022 * ctl.current.zoom)); } f.set(e.pointerId, [e.clientX, e.clientY]); }, up = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };
  const keys = (e: React.KeyboardEvent) => { const f: Record<string, () => void> = { ArrowLeft: () => turn(-0.25), ArrowRight: () => turn(0.25), ArrowUp: () => { ctl.current.rise = Math.min(0.75, ctl.current.rise + 0.1); }, ArrowDown: () => { ctl.current.rise = Math.max(-0.75, ctl.current.rise - 0.1); }, "+": () => zoom(0.9), "=": () => zoom(0.9), "-": () => zoom(1.1) }; if (f[e.key]) { e.preventDefault(); f[e.key](); } };
  const save = async () => { setSaving(true); try { const f = new FormData(), u = shot.current?.(); if (u) { const im = await loadImage(u), k = Math.min(im.height, 1400) / im.height, wide = Math.min(im.width, im.height * 0.72), c = canvas(wide * k, im.height * k); c.getContext("2d")!.drawImage(im, (im.width - wide) / 2, 0, wide, im.height, 0, 0, c.width, c.height); f.set("cover", await toBlob(c)); } f.set("data", JSON.stringify({ name: (worn.slice(0, 2).map(i => i.name).join(" with ") || "Studio outfit").slice(0, 80), tags: [], mode: "fitting", photo_id: model === "you" ? photo?.id : null, items: worn.map((i, z) => ({ id: i.id, z: Z[slotOf(i)] + z / 100 | 0, transform: {} })) })); await api("outfits", "POST", f); mutate("outfits"); toast("Outfit saved. It is in Lookbooks."); } catch (e) { toast(e as Error); } finally { setSaving(false); } };
  const picture = () => { const u = shot.current?.(); if (!u) return; const a = document.createElement("a"); a.href = u; a.download = "toile-outfit.png"; a.click(); };
  const lit = LIGHTS[light], q = find.trim().toLowerCase(), shown = items.filter(i => (q ? `${i.name} ${i.subcategory} ${i.brand} ${i.fabric}`.toLowerCase().includes(q) : i.category === tab)), fallback = <div className="grid place-items-center h-full p-6"><Dressed items={worn} className="h-[60dvh]" /></div>;
  const stay = useCallback(() => setReady(true), []);
  return <div className="room3d" style={{ "--back": lit.back } as React.CSSProperties}>
    <div ref={stage} className="st-stage" tabIndex={0} role="group" aria-label={`3D studio. The figure wears ${worn.map(i => i.name).join(", ") || "nothing from your wardrobe"}. Arrow keys turn it and move up or down, plus and minus zoom.`} data-testid="studio" data-ready={ready && !busy} data-worn={worn.map(i => i.name).join("|")} data-model={model} onPointerDown={e => { fingers.current.set(e.pointerId, [e.clientX, e.clientY]); }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onKeyDown={keys} onWheel={e => zoom(Math.exp(e.deltaY * 0.0007))}>
      {gl ? <Guard fallback={<><p className="absolute top-20 inset-x-0 text-center" role="alert">3D stopped working on this device, so here is a flat picture.</p>{fallback}</>}><Canvas shadows dpr={[0.75, innerWidth < 820 ? 1.5 : 2]} gl={{ preserveDrawingBuffer: true }} camera={{ position: [0, 1, 5.4], fov: 22, near: 0.1, far: 40 }} onCreated={s => { lightRoom(s.gl, s.scene, 0.55); shot.current = () => { s.gl.render(s.scene, s.camera); return s.gl.domElement.toDataURL("image/png"); }; }}><PerformanceMonitor /><AdaptiveDpr pixelated={false} /><Set light={light} /><Rig ctl={ctl}>{(model !== "you" || layers) && <Person figure={figure} onReady={stay} />}</Rig></Canvas></Guard> : fallback}
      {!gl && <p className="absolute top-20 inset-x-4 text-center">This browser or device cannot show 3D, so the outfit is a flat picture.</p>}
      {(busy || (gl && !ready)) && <p className="absolute inset-x-0 bottom-24 text-center" role="status"><span className="pill">{busy || "Setting up the studio"}</span></p>}
    </div>
    <div className="st-bar"><h1>3D studio</h1><Pick label="Who wears it" all={["man", "woman", ...(photo ? ["you"] : [])] as Model[]} value={model} names={{ man: "Man", woman: "Woman", you: "You" }} onChange={change} />{!photo && <Link className="lnk text-[14.5px]" href="/fitting">Add your photo</Link>}</div>
    <div className="st-tools">{model !== "you" && <><button aria-label="Turn left" onClick={() => turn(-Math.PI / 4)}>↺</button><button aria-label="Turn right" onClick={() => turn(Math.PI / 4)}>↻</button></>}<button aria-label="Zoom in" onClick={() => zoom(0.85)}>+</button><button aria-label="Zoom out" onClick={() => zoom(1.18)}>−</button><button aria-label="Undo" disabled={!h.canUndo} onClick={h.undo}>Undo</button><button aria-label="Redo" disabled={!h.canRedo} onClick={h.redo}>Redo</button></div>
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
      <p className="mid text-[13.5px]">{model === "you" ? "Your own photo, with 3D clothes set to your stance. It shows the front only. " : ""}The cut comes from the type of garment and the colour from your piece. It shows a look, not your exact size.{model === "you" && <> <Link className="lnk" href={`/fitting?wear=${on.join(",")}`}>Use your own garment photos instead</Link></>}</p>
    </aside></div>;
}
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
function Rig({ ctl, children }: { ctl: RefObject<Control>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((s, d) => { const dt = Math.min(d, 0.1), c = ctl.current, k = calm() ? 60 : 7, cam = s.camera as THREE.PerspectiveCamera, tall = s.size.width / s.size.height, reach = Math.max(1, 0.62 / Math.max(0.3, tall)), near = c.zoom < 0.98 ? (1 - c.zoom) * 0.62 : 0, y = 0.9 + near + c.rise; if (g.current) g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, c.yaw, k, dt); cam.position.z = THREE.MathUtils.damp(cam.position.z, 5.35 * reach * c.zoom, k, dt); cam.position.y = THREE.MathUtils.damp(cam.position.y, y, k, dt); cam.position.x = 0; cam.rotation.set(0, 0, 0); });
  return <group ref={g}>{children}</group>;
}
/** A seamless studio backdrop: the floor curves up into the wall. */
function Set({ light }: { light: Light }) {
  const l = LIGHTS[light], sweep = useMemo(() => { const p: THREE.Vector2[] = [new THREE.Vector2(5, 0), new THREE.Vector2(-2, 0)]; for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; p.push(new THREE.Vector2(-2 - Math.sin(a) * 1.6, 1.6 - Math.cos(a) * 1.6)); } p.push(new THREE.Vector2(-3.6, 9)); const v: number[] = [], ix: number[] = []; p.forEach((q, i) => { v.push(-16, q.y, q.x, 16, q.y, q.x); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }, []);
  useEffect(() => () => sweep.dispose(), [sweep]); useFrame(s => { s.scene.environmentIntensity = l.env; });
  return <><color attach="background" args={[l.back]} /><mesh geometry={sweep} receiveShadow renderOrder={-50}><meshStandardMaterial color={l.floor} roughness={0.95} side={THREE.DoubleSide} /></mesh><directionalLight position={[2.4, 4.2, 4]} color={l.key} intensity={l.power} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={7} shadow-camera-left={-1.6} shadow-camera-right={1.6} shadow-camera-top={2.4} shadow-camera-bottom={-1.6} /><directionalLight position={[-3, 2.4, 2]} color="#dfe8ff" intensity={l.power * 0.28} /><directionalLight position={[-1.5, 3, -3]} intensity={l.power * 0.5} /></>;
}
