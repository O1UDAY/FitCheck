"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { canvas, loadImage, toBlob } from "@/lib/client";
import type { Item } from "@/lib/items";
import { useLook } from "@/lib/photos";
import { Dressed, Poses } from "../dressed";
import { Pick } from "../ui";
import { Guard, hasWebGL, lightRoom } from "./kit";
import { type Figure, Person } from "./person";
export const LIGHTS = { Studio: { back: "#e4e2dc", floor: "#dedbd4", key: "#fff6ea", power: 2.3, env: 0.55 }, Daylight: { back: "#d3dee6", floor: "#d6dadb", key: "#ffffff", power: 2.9, env: 0.75 }, Evening: { back: "#4a3b33", floor: "#54443a", key: "#ffc58d", power: 2.6, env: 0.3 }, Night: { back: "#1c1e24", floor: "#24262d", key: "#cfdcff", power: 2.4, env: 0.22 } } as const;
export type Light = keyof typeof LIGHTS;
type Control = { yaw: number; zoom: number; rise: number };
/** Gives the current picture of the stage, or null before it is ready. */
export type Shot = RefObject<(() => string) | null>;
/** The middle of the stage as a cover picture, so the figure is not lost in an empty room. */
export async function coverOf(shotRef: Shot, type?: string) { const u = shotRef.current?.(); if (!u) return null; const im = await loadImage(u), k = Math.min(im.height, 1400) / im.height, wide = Math.min(im.width, im.height * 0.72), c = canvas(wide * k, im.height * k); c.getContext("2d")!.drawImage(im, (im.width - wide) / 2, 0, wide, im.height, 0, 0, c.width, c.height); return type ? toBlob(c, type) : toBlob(c); }
/** A dressed person in a 3D studio: drag to turn, pinch or scroll to zoom, and arrow keys do the same. */
export function Stage({ figure, worn, model, light = "Studio", busy = "", shotRef, front = false, page = false, name = "3D studio", tools }: { /** Null while a photo is still being read. */ figure: Figure | null; worn: Item[]; model: string; light?: Light; busy?: string; shotRef: Shot; /** A photo can only be seen from the front. */ front?: boolean; /** Part of a longer page, which must still scroll over it. */ page?: boolean; name?: string; tools?: React.ReactNode }) {
  const [gl] = useState(hasWebGL), [ready, setReady] = useState(false), [solid, setSolid] = useState(false), look = useLook(worn, model === "man"), photo = model === "man" && !solid && look.src, solidShot = useRef<(() => string) | null>(null), extra = worn.filter(i => i.category === "accessories").length, ctl = useRef<Control>({ yaw: 0, zoom: 1, rise: 0 }), fingers = useRef(new Map<number, [number, number]>()), wake = useRef<() => void>(() => {}), stay = () => setReady(true);
  useEffect(() => { ctl.current = { yaw: 0, zoom: 1, rise: 0 }; wake.current(); }, [model]);
  const rise = (d: number) => { ctl.current.rise = Math.min(0.75, Math.max(-0.75, ctl.current.rise + d)); wake.current(); }, zoom = (k: number) => { ctl.current.zoom = Math.min(1.15, Math.max(0.34, ctl.current.zoom * k)); wake.current(); }, turn = (d: number) => { if (!front) ctl.current.yaw += d; wake.current(); };
  const move = (e: React.PointerEvent) => { const f = fingers.current, was = f.get(e.pointerId); if (!was) return; const dx = e.clientX - was[0], dy = e.clientY - was[1]; if (f.size > 1) { const other = [...f].find(([k]) => k !== e.pointerId)![1], a = Math.hypot(was[0] - other[0], was[1] - other[1]), b = Math.hypot(e.clientX - other[0], e.clientY - other[1]); if (b > 1) zoom(a / b); } else { turn(dx * 0.009); rise(dy * 0.0022 * ctl.current.zoom); } f.set(e.pointerId, [e.clientX, e.clientY]); }, up = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };
  const keys = (e: React.KeyboardEvent) => { const f: Record<string, () => void> = { ArrowLeft: () => turn(-0.25), ArrowRight: () => turn(0.25), ArrowUp: () => rise(0.1), ArrowDown: () => rise(-0.1), "+": () => zoom(0.9), "=": () => zoom(0.9), "-": () => zoom(1.1) }; if (f[e.key]) { e.preventDefault(); f[e.key](); } };
  const box = useRef<HTMLDivElement>(null);
  // Listened to directly, because the page itself must not scroll while the figure is being zoomed.
  useEffect(() => { const el = box.current, f = (e: WheelEvent) => { if (page && !e.ctrlKey) return; e.preventDefault(); ctl.current.zoom = Math.min(1.15, Math.max(0.34, ctl.current.zoom * Math.exp(e.deltaY * 0.0007))); wake.current(); }; el?.addEventListener("wheel", f, { passive: false }); return () => el?.removeEventListener("wheel", f); }, [page]);
  // Saved covers and downloads show what is on the stage, photo or 3D.
  useEffect(() => { shotRef.current = photo ? () => photo : solidShot.current && (() => solidShot.current!()); }, [photo, shotRef]);
  const flat = <div className="grid place-items-center h-full p-6"><Dressed items={worn} className="h-[52dvh]" /></div>;
  return <><div ref={box} className="st-stage" style={page ? { touchAction: "pan-y" } : undefined} tabIndex={0} role="group" aria-label={`${name}. The figure wears ${worn.map(i => i.name).join(", ") || "nothing from your wardrobe"}. Arrow keys turn it and move up or down, plus and minus zoom.`} data-testid="studio" data-ready={(!!photo || ready) && !busy} data-view={photo ? "photo" : "3d"} data-worn={worn.map(i => i.name).join("|")} data-model={model} onPointerDown={e => { fingers.current.set(e.pointerId, [e.clientX, e.clientY]); }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onKeyDown={keys}>
      {photo ? <div className="st-photo"><Dressed items={worn} className="h-full" /></div> : gl ? <Guard fallback={<><p className="absolute top-20 inset-x-0 text-center" role="alert">3D stopped working on this device, so here is a flat picture.</p>{flat}</>}><Canvas shadows frameloop="demand" dpr={[0.75, innerWidth < 820 ? 1.5 : 2]} gl={{ preserveDrawingBuffer: true }} camera={{ position: [0, 1, 5.4], fov: 22, near: 0.1, far: 40 }} onCreated={s => { wake.current = () => s.invalidate(); s.gl.debug.checkShaderErrors = process.env.NODE_ENV === "development"; s.gl.shadowMap.autoUpdate = false; s.gl.shadowMap.needsUpdate = true; lightRoom(s.gl, s.scene, 0.55); solidShot.current = () => { s.gl.render(s.scene, s.camera); return s.gl.domElement.toDataURL("image/png"); }; shotRef.current = solidShot.current; }}><Backdrop light={light} /><Rig ctl={ctl}>{figure && <Person figure={figure} onReady={stay} />}</Rig></Canvas></Guard> : flat}
      {model === "man" && (look.src || look.making || look.error) && <div className="st-view">{look.src ? <Pick label="View" all={["Photo", "3D"] as const} value={solid ? "3D" : "Photo"} onChange={v => { if (v === "3D") setReady(false); setSolid(v === "3D"); }} /> : <span className="pill" role="status">{look.making ? "Making a real photo" : look.error}</span>}{photo && <Poses items={worn} photo />}{photo && extra > 0 && <span className="pill">Accessories show in 3D only</span>}</div>}
      {!gl && !photo && <p className="absolute top-20 inset-x-4 text-center">This browser or device cannot show 3D, so the outfit is a flat picture.</p>}
      {(busy || (gl && !ready && !photo)) && <p className="absolute inset-x-0 bottom-24 text-center" role="status"><span className="pill">{busy || "Setting up the studio"}</span></p>}
    </div>
    <div className="st-tools">{!photo && <>{!front && <><button aria-label="Turn left" onClick={() => turn(-Math.PI / 4)}>↺</button><button aria-label="Turn right" onClick={() => turn(Math.PI / 4)}>↻</button></>}<button aria-label="Zoom in" onClick={() => zoom(0.85)}>+</button><button aria-label="Zoom out" onClick={() => zoom(1.18)}>−</button></>}{tools}</div></>;
}
const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
/** Draws only while something moves. A figure that stands still costs nothing. */
function Rig({ ctl, children }: { ctl: RefObject<Control>; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame((s, d) => { const dt = Math.min(d, 0.1), c = ctl.current, k = calm() ? 60 : 7, cam = s.camera as THREE.PerspectiveCamera, tall = s.size.width / s.size.height, reach = Math.max(1, 0.62 / Math.max(0.3, tall)), near = c.zoom < 0.98 ? (1 - c.zoom) * 0.62 : 0, y = 0.9 + near + c.rise; if (g.current) g.current.rotation.y = THREE.MathUtils.damp(g.current.rotation.y, c.yaw, k, dt); cam.position.z = THREE.MathUtils.damp(cam.position.z, 5.35 * reach * c.zoom, k, dt); cam.position.y = THREE.MathUtils.damp(cam.position.y, y, k, dt); cam.position.x = 0; cam.rotation.set(0, 0, 0); const left = g.current ? Math.abs(g.current.rotation.y - c.yaw) : 0; if (left > 0.0005) s.gl.shadowMap.needsUpdate = true; if (left > 0.0005 || Math.abs(cam.position.z - 5.35 * reach * c.zoom) > 0.0005 || Math.abs(cam.position.y - y) > 0.0005) s.invalidate(); });
  return <group ref={g}>{children}</group>;
}
/** A seamless studio backdrop: the floor curves up into the wall. */
function Backdrop({ light }: { light: Light }) {
  const l = LIGHTS[light], sweep = useMemo(() => { const p: THREE.Vector2[] = [new THREE.Vector2(5, 0), new THREE.Vector2(-2, 0)]; for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; p.push(new THREE.Vector2(-2 - Math.sin(a) * 1.6, 1.6 - Math.cos(a) * 1.6)); } p.push(new THREE.Vector2(-3.6, 9)); const v: number[] = [], ix: number[] = []; p.forEach((q, i) => { v.push(-16, q.y, q.x, 16, q.y, q.x); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; }, []);
  useEffect(() => () => sweep.dispose(), [sweep]); useFrame(s => { s.scene.environmentIntensity = l.env; });
  return <><color attach="background" args={[l.back]} /><mesh geometry={sweep} receiveShadow renderOrder={-50}><meshStandardMaterial color={l.floor} roughness={0.95} side={THREE.DoubleSide} /></mesh><directionalLight position={[2.4, 4.2, 4]} color={l.key} intensity={l.power} castShadow shadow-mapSize={innerWidth < 820 ? [1024, 1024] : [2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-radius={7} shadow-camera-left={-1.6} shadow-camera-right={1.6} shadow-camera-top={2.4} shadow-camera-bottom={-1.6} /><directionalLight position={[-3, 2.4, 2]} color="#dfe8ff" intensity={l.power * 0.28} /><directionalLight position={[-1.5, 3, -3]} intensity={l.power * 0.5} /></>;
}
