"use client";
import { useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { bodyPoints, type Cloth, clothMaterial, geometry, manifest, type Pose, skeleton, texture, type Who } from "@/lib/body/load";
import { armOf, type Fitted, fitTop } from "@/lib/body/fit";
import { drape, type Photo } from "@/lib/body/drape";
import { photoRig } from "@/lib/body/photo";
import type { Extra } from "@/lib/body/wear";
import type { Pose as Joints } from "@/lib/fitting/warp";
import { addExtras } from "./extras";
export type Layers = { back: HTMLCanvasElement; front: HTMLCanvasElement; bare: HTMLCanvasElement; tone: string; joints: Joints; w: number; h: number };
export type Figure = { who: Who; skin?: string; hair?: string; hairColour?: string; clothes: (Cloth & { photo?: Photo })[]; extras?: { kind: Extra; colour: string }[]; pose?: Pose; /** Leaves out the inside of a garment, for pictures that are laid over a body. */ front?: boolean; photo?: Layers | null; /** Clothes only, for catalogue pictures. */ solo?: boolean };
const NORMALS = new Set(["biker","blazer","boots","cardigan","coat","hoodie","jeans","jeans_loose","knit","monk","oxford","puffer","shirt","tee","tee_long","trousers"]);
/** How far each covered layer gives way, in metres. The skin gives way a little more than the deepest layer. */
const GAP = 0.024, back = (rank: number) => Math.min(0.05, rank * GAP);
const canvasMap = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Builds a dressed person as one group. Whatever is covered is pressed to the skin and gives way to the layer above it. */
export async function buildPerson(f: Figure): Promise<THREE.Group> {
  const m = await manifest(), group = new THREE.Group(), rig = f.photo ? photoRig(m, f.who, f.photo.joints) : null, skel = rig?.skeleton ?? skeleton(m, f.who, f.pose), order = [...new Set(f.clothes.map(c => c.layer))].sort((a, b) => b - a), low = Math.min(0.058, back(order.length) + 0.008); group.add(rig?.root ?? skel.bones[0]);
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, order = 0) => { const s = new THREE.SkinnedMesh(g, mat); s.bind(skel, new THREE.Matrix4()); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; s.renderOrder = order; group.add(s); return s; };
  const [bg, pts] = await Promise.all([geometry(`body.${f.who}`), bodyPoints("")]), arm = armOf(m, f.who);
  // Tops take the length of the real garment first, because the trousers and the skin under them depend on it.
  const tops = new Set(["tee", "tee_long", "polo", "shirt", "shirt_plain", "knit", "rib", "hoodie", "cardigan", "puffer", "blazer"]);
  const ready = await Promise.all(f.clothes.map(async c => { const g = await geometry(`${c.model}.${f.who}`), own = c.photo ? await drape(c.photo, c.model, f.who).catch(() => null) : null, fitted: Fitted | null = own?.fitted ?? (!own && tops.has(c.model) ? fitTop(g, bg, m, f.who, null, "regular", [1, 1]) : null); return { c, g, own, fitted }; })), lowest = Math.min(9, ...ready.map(r => r.fitted?.hem ?? 9));
  const at = bg.attributes.position, reachOf = new Map<number, number>(); for (let i = 0; i < pts.length; i++) if (at.getY(i) > 0.1 && Math.abs(at.getX(i)) > 0.2) reachOf.set(pts[i], arm.place(at.getX(i), at.getY(i), at.getZ(i)).t);
  // Skin beyond the end of a short or pushed-up sleeve stays visible.
  const hidden = new Set(ready.flatMap(({ c, fitted }) => (c.cut && c.layer === 1 ? [] : (m.meshes[c.model]?.hides ?? []).filter(p => !fitted || (reachOf.get(p) ?? 0) < fitted.sleeve - 0.03))));
  const body = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(bg.attributes)) body.setAttribute(k, a); const ix = bg.index!.array, keep: number[] = [], bx = bg.attributes.position, reach = f.photo ? 0.27 : 9; for (let i = 0; i < ix.length; i += 3) if (Math.abs(bx.getX(ix[i])) < reach && !(hidden.has(pts[ix[i]]) && hidden.has(pts[ix[i + 1]]) && hidden.has(pts[ix[i + 2]]))) keep.push(ix[i], ix[i + 1], ix[i + 2]); body.setIndex(keep); body.boundingSphere = bg.boundingSphere;
  const flat = (c: Partial<Cloth>, t: THREE.Texture | null, x: THREE.MeshPhysicalMaterialParameters = {}) => clothMaterial({ model: "", layer: 0, ...c }, t, null, x);
  if (f.photo && rig) {
    // The photo is painted before the clothes and its head and hands after them.
    const p = f.photo, W = p.w * rig.scale, H = p.h * rig.scale, sheet = (c: HTMLCanvasElement, order: number, z: number) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: canvasMap(c), transparent: order > 0, ...(order < 0 ? { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } : {}), depthTest: false, depthWrite: false, toneMapped: false })); s.position.set((p.w / 2 - rig.centre) * rig.scale, rig.ground - H / 2, z); s.renderOrder = order; group.add(s); return s; };
    sheet(p.bare, -30, 0); sheet(p.back, -20, 0).name = "photo";
    // The body itself is not drawn. It only hides cloth that is behind it, such as the back of a collar.
    add(body, flat({ push: low }, null, { colorWrite: false, side: THREE.FrontSide, alphaTest: 0 }), -10); sheet(p.front, 60, 0);
  } else if (!f.solo) {
    const [skin, eyes, eg, bw, bwt, la, lat] = await Promise.all([texture(f.skin ?? `skin_${f.who}`), texture("eyes"), geometry(`eyes.${f.who}`), geometry(`brows.${f.who}`), texture("brows"), geometry(`lashes.${f.who}`), texture("lashes")]);
    add(body, flat({ push: low, rough: 0.54 }, skin, { side: THREE.FrontSide, alphaTest: 0, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color("#c96a52"), specularIntensity: 0.45, color: new THREE.Color("#eedfd4") })).name = "skin";
    add(eg, flat({ rough: 0.08, push: low }, eyes, { side: THREE.FrontSide, transparent: true, alphaTest: 0.02 }), 1); add(bw, flat({ rough: 1, dye: f.hairColour ?? "#1c1613", push: low - 0.006 }, bwt, { transparent: true, alphaTest: 0.05, depthWrite: false }), 2); add(la, flat({ rough: 1, push: low - 0.004 }, lat, { transparent: true, alphaTest: 0.05, depthWrite: false }), 3);
    const capped = f.extras?.some(e => e.kind === "beanie" || e.kind === "cap"); if (f.hair) { const [g, t] = await Promise.all([geometry(`${f.hair}.${f.who}`), texture(f.hair)]); const c = { rough: 0.62, dye: f.hairColour ?? "#17110e", push: low - 0.012, ...(capped ? { ceil: m.people[f.who].face.eyeL[1] + 0.026 } : {}) }; add(g, flat(c, t, { alphaTest: 0.6 }), 4); /* thin strands at the edges fade out instead of ending in a hard line */ add(g, flat(c, t, { transparent: true, alphaTest: 0.03, depthWrite: false }), 40).castShadow = false; }
  }
  await Promise.all(ready.map(async ({ c, g, own, fitted }) => { const [t, n] = await Promise.all([texture(c.model), NORMALS.has(c.model) ? texture(`${c.model}.n|data`) : null]); add(own?.shape ?? fitted?.shape ?? g, clothMaterial({ push: back(order.indexOf(c.layer)), ...c, ...(c.waist != null && c.waist < 9 ? { waist: Math.min(c.waist, lowest + 0.035) } : {}), fitted: !!fitted }, t, n, f.front ? { side: THREE.FrontSide } : {}, own && { map: own.map, all: c.photo!.all, patch: own.patch }, g), 5 + c.layer).name = c.model; }));
  if (f.extras?.length) await addExtras(group, skel, m, f.who, f.extras, add);
  group.userData.skeleton = skel; group.position.y = -m.people[f.who].floor; group.userData.dispose = () => { group.traverse(o => { const x = o as THREE.Mesh; if (x.isMesh) [x.material].flat().forEach(m => m.dispose()); }); body.dispose(); skel.dispose(); }; return group;
}
/** Lets the graphics card prepare in the background, so the page does not freeze. The library's own version of this fails when the page is left halfway. */
export async function prepare({ gl, camera, scene }: { gl: THREE.WebGLRenderer; camera: THREE.Camera; scene: THREE.Scene }, person: THREE.Group, wanted: () => boolean = () => true) { try { gl.compile(person, camera, scene); for (const end = performance.now() + 20_000; wanted() && performance.now() < end && !gl.info.programs?.every(p => (p as unknown as { isReady(): boolean }).isReady());) await new Promise(r => setTimeout(r, 16)); } catch { /* it is then prepared while drawing */ } }
/** Draws each part once inside a single pixel, one part per frame, so the first real picture does not hold up the page. Needs a prepared person. */
async function warmUp({ gl, camera, scene }: { gl: THREE.WebGLRenderer; camera: THREE.Camera; scene: THREE.Scene }, person: THREE.Group, wanted: () => boolean) {
  const parts: THREE.Object3D[] = []; person.traverse(o => { if ((o as THREE.Mesh).isMesh && o.visible) parts.push(o); });
  for (const part of parts) {
    if (!wanted()) return;
    try { parts.forEach(o => { o.visible = o === part; }); scene.add(person); gl.setScissor(0, 0, 1, 1); gl.setScissorTest(true); gl.shadowMap.needsUpdate = true; gl.render(scene, camera); } catch { return; /* it is then prepared while drawing */ } finally { gl.setScissorTest(false); person.removeFromParent(); parts.forEach(o => { o.visible = true; }); }
    await new Promise(r => setTimeout(r, 0));
  }
}
export function Person({ figure, onReady }: { figure: Figure; onReady?: () => void }) {
  const [g, set] = useState<THREE.Group | null>(null), [err, setErr] = useState<Error | null>(null), get = useThree(s => s.get);
  useEffect(() => { let on = true, mine: THREE.Group | null = null; buildPerson(figure).then(async x => { await prepare(get(), x, () => on); await warmUp(get(), x, () => on); return x; }).then(x => { if (!on) return x.userData.dispose(); mine = x; set(x); onReady?.(); }, e => on && setErr(e)); return () => { on = false; const old = mine; if (old) setTimeout(() => old.userData.dispose(), 1500); }; /* the caller keeps the same figure object until something is changed */ }, [figure]); // eslint-disable-line react-hooks/exhaustive-deps
  // Shadows are drawn again only when the person changes.
  useEffect(() => { const s = get(); s.gl.shadowMap.needsUpdate = true; s.invalidate(); }, [g, get]);
  if (err) throw err; return g && <primitive object={g} />;
}
