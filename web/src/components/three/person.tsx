"use client";
import { useEffect, useState } from "react";
import * as THREE from "three";
import { bodyPoints, type Cloth, clothMaterial, geometry, manifest, type Pose, skeleton, texture, type Who } from "@/lib/body/load";
import { photoRig } from "@/lib/body/photo";
import type { Extra } from "@/lib/body/wear";
import type { Pose as Joints } from "@/lib/fitting/warp";
import { addExtras } from "./extras";
export type Layers = { back: HTMLCanvasElement; front: HTMLCanvasElement; bare: HTMLCanvasElement; tone: string; joints: Joints; w: number; h: number };
export type Figure = { who: Who; skin?: string; hair?: string; hairColour?: string; clothes: (Cloth & { print?: string })[]; extras?: { kind: Extra; colour: string }[]; pose?: Pose; /** Leaves out the inside of a garment, for pictures that are laid over a body. */ front?: boolean; photo?: Layers | null; /** Clothes only, for catalogue pictures. */ solo?: boolean };
const NORMALS = new Set(["biker","blazer","boots","cardigan","coat","hoodie","jeans","jeans_loose","knit","monk","oxford","puffer","shirt","tee","tee_long","trousers"]);
/** How far each covered layer gives way, in metres. The skin gives way a little more than the deepest layer. */
const GAP = 0.024, back = (rank: number) => Math.min(0.05, rank * GAP);
const canvasMap = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Finds the cloth in a cutout and centres it on the chest. */
async function printOf(url: string, g: THREE.BufferGeometry) { const t = await new THREE.TextureLoader().loadAsync(url); t.colorSpace = THREE.SRGBColorSpace; const im = t.image as HTMLImageElement, c = document.createElement("canvas"), k = 200 / Math.max(im.width, im.height); c.width = im.width * k; c.height = im.height * k; const q = c.getContext("2d", { willReadFrequently: true })!; q.drawImage(im, 0, 0, c.width, c.height); const d = q.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0; const mid = c.height * 0.72;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 128) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); if (Math.abs(y - mid) < 4) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
  if (x1 <= x0) return null; const p = g.attributes.position; let lo = 9, hi = -9, half = 0; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(p.getX(i)) < 0.2) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } const at = lo + (hi - lo) * 0.28; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - at) < 0.02 && Math.abs(p.getX(i)) < 0.24) half = Math.max(half, Math.abs(p.getX(i)));
  const sx = (2 * half) / ((x1 - x0) / c.width), sy = (hi - lo) / ((y1 - y0) / c.height), cx = (x0 + x1) / 2 / c.width; return { map: t, box: [-cx * sx, hi - (1 - y0 / c.height) * sy, sx, sy] as [number, number, number, number] }; }
/** Builds a dressed person as one group. Whatever is covered is pressed to the skin and gives way to the layer above it. */
export async function buildPerson(f: Figure): Promise<THREE.Group> {
  const m = await manifest(), group = new THREE.Group(), rig = f.photo ? photoRig(m, f.who, f.photo.joints) : null, skel = rig?.skeleton ?? skeleton(m, f.who, f.pose), order = [...new Set(f.clothes.map(c => c.layer))].sort((a, b) => b - a), low = Math.min(0.058, back(order.length) + 0.008); group.add(rig?.root ?? skel.bones[0]);
  const add = (g: THREE.BufferGeometry, mat: THREE.Material, order = 0) => { const s = new THREE.SkinnedMesh(g, mat); s.bind(skel, new THREE.Matrix4()); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; s.renderOrder = order; group.add(s); return s; };
  const hidden = new Set(f.clothes.flatMap(c => (c.cut && c.layer === 1 ? [] : m.meshes[c.model]?.hides ?? []))), [bg, pts] = await Promise.all([geometry(`body.${f.who}`), bodyPoints("")]);
  const body = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(bg.attributes)) body.setAttribute(k, a); const ix = bg.index!.array, keep: number[] = [], bx = bg.attributes.position, reach = f.photo ? 0.27 : 9; for (let i = 0; i < ix.length; i += 3) if (Math.abs(bx.getX(ix[i])) < reach && !(hidden.has(pts[ix[i]]) && hidden.has(pts[ix[i + 1]]) && hidden.has(pts[ix[i + 2]]))) keep.push(ix[i], ix[i + 1], ix[i + 2]); body.setIndex(keep); body.boundingSphere = bg.boundingSphere;
  const flat = (c: Partial<Cloth>, t: THREE.Texture | null, x: THREE.MeshPhysicalMaterialParameters = {}) => clothMaterial({ model: "", layer: 0, ...c }, t, null, x);
  if (f.photo && rig) {
    // The photo is painted before the clothes and its head and hands after them.
    const p = f.photo, W = p.w * rig.scale, H = p.h * rig.scale, sheet = (c: HTMLCanvasElement, order: number, z: number) => { const s = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: canvasMap(c), transparent: order > 0, ...(order < 0 ? { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}), depthTest: false, depthWrite: false, toneMapped: false })); s.position.set((p.w / 2 - rig.centre) * rig.scale, rig.ground - H / 2, z); s.renderOrder = order; group.add(s); return s; };
    sheet(p.bare, -30, 0); sheet(p.back, -20, 0).name = "photo";
    // The body itself is not drawn. It only hides cloth that is behind it, such as the back of a collar.
    add(body, flat({ push: low }, null, { colorWrite: false, side: THREE.FrontSide, alphaTest: 0 }), -10); sheet(p.front, 60, 0);
  } else if (!f.solo) {
    const [skin, eyes, eg, bw, bwt, la, lat] = await Promise.all([texture(f.skin ?? `skin_${f.who}`), texture("eyes"), geometry(`eyes.${f.who}`), geometry(`brows.${f.who}`), texture("brows"), geometry(`lashes.${f.who}`), texture("lashes")]);
    add(body, flat({ push: low, rough: 0.54 }, skin, { side: THREE.FrontSide, alphaTest: 0, sheen: 0.25, sheenRoughness: 0.5, sheenColor: new THREE.Color("#c96a52"), specularIntensity: 0.45, color: new THREE.Color("#eedfd4") })).name = "skin";
    add(eg, flat({ rough: 0.08, push: low }, eyes, { side: THREE.FrontSide, transparent: true, alphaTest: 0.02 }), 1); add(bw, flat({ rough: 1, dye: f.hairColour ?? "#1c1613", push: low - 0.006 }, bwt, { transparent: true, alphaTest: 0.05, depthWrite: false }), 2); add(la, flat({ rough: 1, push: low - 0.004 }, lat, { transparent: true, alphaTest: 0.05, depthWrite: false }), 3);
    const capped = f.extras?.some(e => e.kind === "beanie" || e.kind === "cap"); if (f.hair) { const [g, t] = await Promise.all([geometry(`${f.hair}.${f.who}`), texture(f.hair)]); const c = { rough: 0.62, dye: f.hairColour ?? "#17110e", push: low - 0.012, ...(capped ? { ceil: m.people[f.who].face.eyeL[1] + 0.026 } : {}) }; add(g, flat(c, t, { alphaTest: 0.6 }), 4); /* thin strands at the edges fade out instead of ending in a hard line */ add(g, flat(c, t, { transparent: true, alphaTest: 0.03, depthWrite: false }), 40).castShadow = false; }
  }
  await Promise.all(f.clothes.map(async c => { const [g, t, n] = await Promise.all([geometry(`${c.model}.${f.who}`), texture(c.model), NORMALS.has(c.model) ? texture(`${c.model}.n|data`) : null]), print = c.print ? await printOf(c.print, g).catch(() => null) : null; add(g, clothMaterial({ push: back(order.indexOf(c.layer)), ...c }, t, n, f.front ? { side: THREE.FrontSide } : {}, print, g), 5 + c.layer).name = c.model; }));
  if (f.extras?.length) await addExtras(group, skel, m, f.who, f.extras, add);
  group.userData.skeleton = skel; group.position.y = -m.people[f.who].floor; group.userData.dispose = () => { group.traverse(o => { const x = o as THREE.Mesh; if (x.isMesh) [x.material].flat().forEach(m => m.dispose()); }); body.dispose(); skel.dispose(); }; return group;
}
export function Person({ figure, onReady }: { figure: Figure; onReady?: () => void }) {
  const [g, set] = useState<THREE.Group | null>(null), [err, setErr] = useState<Error | null>(null);
  useEffect(() => { let on = true, mine: THREE.Group | null = null; buildPerson(figure).then(x => { if (!on) return x.userData.dispose(); mine = x; set(x); onReady?.(); }, e => on && setErr(e)); return () => { on = false; const old = mine; if (old) setTimeout(() => old.userData.dispose(), 1500); }; /* the caller keeps the same figure object until something is changed */ }, [figure]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) throw err; return g && <primitive object={g} />;
}
