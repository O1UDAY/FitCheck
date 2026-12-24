"use client";
import * as THREE from "three";
/** The body and garments made by tools/body. Every garment is bound to the same bones as the body, so it follows the pose. */
export type Who = "man" | "woman";
type Bone = { name: string; parent: number; at: [number, number, number]; to: [number, number, number] };
type Mesh = { n: number; tris: number; wide: boolean; hides?: number[] };
export type Manifest = { /** Changes whenever a 3D file does. */ v: string; meshes: Record<string, Mesh>; people: Record<Who, { face: { eyeL: [number, number, number]; eyeR: [number, number, number]; mouth: [number, number, number] }; bones: Bone[]; height: number; floor: number }> };
const once = <T,>(fn: (k: string) => Promise<T>) => { const m = new Map<string, Promise<T>>(); return (k: string) => { let p = m.get(k); if (!p) { p = fn(k); p.catch(() => m.delete(k)); m.set(k, p); } return p; }; };
const load = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error("A part of the 3D figure could not be loaded."); return r; };
const manifests = once(async () => (await load("/body/manifest.json")).json() as Promise<Manifest>);
export const manifest = () => manifests("");
const get = async (f: string) => load(`/body/${f}?v=${(await manifest()).v}`);
/** Which body point each body vertex came from, to hide skin that a garment covers. */
export const bodyPoints = once(async () => new Uint16Array(await (await get("body.points.bin")).arrayBuffer()));
export const geometry = once(async key => {
  const [name, who] = key.split("."), m = (await manifest()).meshes[name], b = await (await get(`${name}.${who}.bin`)).arrayBuffer(), g = new THREE.BufferGeometry(); let o = 0;
  const take = <T,>(make: (o: number) => T, bytes: number) => { const a = make(o); o += bytes; return a; }, n = m.n;
  const pos = take(o => new Float32Array(b, o, n * 3), n * 12), tight = take(o => new Float32Array(b, o, n * 3), n * 12), nor = take(o => new Int8Array(b, o, n * 4), n * 4), uv = take(o => new Float32Array(b, o, n * 2), n * 8), si = take(o => new Uint8Array(b, o, n * 4), n * 4), sw = take(o => new Uint8Array(b, o, n * 4), n * 4), idx = m.wide ? new Uint32Array(b, o) : new Uint16Array(b, o);
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("tight", new THREE.BufferAttribute(tight, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 4, true)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); g.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.boundingSphere!.radius *= 1.6; return g;
});
export const texture = once(async key => { const [file, kind] = key.split("|"), t = await new THREE.TextureLoader().loadAsync(`/body/${file}.webp?v=${(await manifest()).v}`); if (kind !== "data") t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
type V3 = [number, number, number];
/** Directions of the limbs, seen from the front: x to the figure's left, y up, z forward. */
export type Pose = { armL: V3; foreL: V3; armR: V3; foreR: V3; thighL: V3; shinL: V3; thighR: V3; shinR: V3; lean?: number; head?: V3 };
/** Standing at ease, with the weight on one leg. The library's own pose holds the arms and legs apart. */
export const STAND: Pose = { armL: [0.15, -1, -0.05], foreL: [0.05, -1, 0.2], armR: [-0.15, -1, -0.08], foreR: [-0.03, -1, 0.15], thighL: [0.07, -1, 0.03], shinL: [0.03, -1, -0.03], thighR: [-0.05, -1, 0.05], shinR: [-0.05, -1, -0.07], head: [0.03, 0.05, 0] };
const LIMBS: [string, string, keyof Pose][] = [["upperarm01.L", "lowerarm01.L", "armL"], ["lowerarm01.L", "wrist.L", "foreL"], ["upperarm01.R", "lowerarm01.R", "armR"], ["lowerarm01.R", "wrist.R", "foreR"], ["upperleg01.L", "lowerleg01.L", "thighL"], ["lowerleg01.L", "foot.L", "shinL"], ["upperleg01.R", "lowerleg01.R", "thighR"], ["lowerleg01.R", "foot.R", "shinR"]];
export function skeleton(m: Manifest, who: Who, pose: Pose = STAND) {
  const list = m.people[who].bones, bones = list.map(b => { const x = new THREE.Bone(); x.name = b.name; return x; }), at = (n: string) => new THREE.Vector3(...list.find(b => b.name === n)!.at), of = (n: string) => bones.find(b => b.name === n)!, inv = list.map(b => new THREE.Matrix4().makeTranslation(-b.at[0], -b.at[1], -b.at[2]));
  list.forEach((b, i) => { const p = b.parent >= 0 ? list[b.parent].at : [0, 0, 0]; bones[i].position.set(b.at[0] - p[0], b.at[1] - p[1], b.at[2] - p[2]); if (b.parent >= 0) bones[b.parent].add(bones[i]); });
  if (pose.lean) of("spine04").rotation.z = pose.lean; if (pose.head) of("head").rotation.set(...pose.head);
  of("clavicle.L").rotation.z = -0.07; of("clavicle.R").rotation.z = 0.07;
  const world = new THREE.Quaternion(), turn = new THREE.Quaternion();
  for (const [from, to, k] of LIMBS) { const b = of(from), rest = at(to).sub(at(from)).normalize(), want = new THREE.Vector3(...(pose[k] as V3)).normalize(); bones[0].updateMatrixWorld(true); b.parent!.getWorldQuaternion(world); turn.setFromUnitVectors(rest, want); b.quaternion.copy(world.invert().multiply(turn)); }
  // Feet stay flat on the floor and point slightly outwards.
  for (const [n, y] of [["foot.L", 0.1], ["foot.R", -0.14]] as const) { const b = of(n); bones[0].updateMatrixWorld(true); b.parent!.getWorldQuaternion(world); b.quaternion.copy(world.invert().multiply(turn.setFromEuler(new THREE.Euler(0, y, 0)))); }
  bones[0].updateMatrixWorld(true); return new THREE.Skeleton(bones, inv);
}
export type Cloth = { model: string; /** Colour to dye the cloth with, or none to keep its own. */ dye?: string | null; keep?: number; /** 0 is next to the skin. */ layer: number; /** How far it is pressed to the skin under something else. */ press?: number; push?: number; /** Metres of extra room, for relaxed and baggy cuts. */ room?: number; /** Nothing is drawn below or above these heights. */ cut?: number; ceil?: number; /** Pressed to the leg above this height, for boots under trousers. */ shaft?: number; /** Pressed to the waist above this height, for trousers under a top. */ waist?: number; /** Plain cloth: folds only, no picture. */ flat?: boolean; shine?: number; rough?: number };
const mean = new Map<string, number>();
/** Average brightness of the part of a cloth picture that the garment really uses, so a dye keeps folds and seams but not the old colour. */
export function brightness(t: THREE.Texture, g?: THREE.BufferGeometry) {
  const k = t.uuid + (g?.uuid ?? ""), had = mean.get(k); if (had != null) return had; const N = 128, c = document.createElement("canvas"); c.width = c.height = N; const q = c.getContext("2d", { willReadFrequently: true })!; q.drawImage(t.image as CanvasImageSource, 0, 0, N, N); const d = q.getImageData(0, 0, N, N).data, uv = g?.attributes.uv; let s = 0, n = 0; const wrap = (v: number) => Math.min(N - 1, Math.floor((v - Math.floor(v)) * N));
  for (let j = 0, m = uv?.count ?? N * N; j < m; j++) { const i = (uv ? wrap(1 - uv.getY(j)) * N + wrap(uv.getX(j)) : j) * 4; if (d[i + 3] < 40) continue; const l = new THREE.Color().setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, THREE.SRGBColorSpace); s += 0.2126 * l.r + 0.7152 * l.g + 0.0722 * l.b; n++; }
  const v = n ? Math.max(s / n, 0.004) : 0.2; mean.set(k, v); return v;
}
/** Cloth that is pressed to the skin when covered, and that always gives way to the layer above it. */
export function clothMaterial(c: Cloth, map: THREE.Texture | null, normal: THREE.Texture | null, extra: THREE.MeshPhysicalMaterialParameters = {}, print?: { map: THREE.Texture; box: [number, number, number, number] } | null, shape?: THREE.BufferGeometry) {
  const m = new THREE.MeshPhysicalMaterial({ map, normalMap: normal, roughness: c.rough ?? 0.86, clearcoat: c.shine ?? 0, clearcoatRoughness: 0.35, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.45, envMapIntensity: 1, ...extra });
  const u = { uPress: { value: c.press ?? 0 }, uRoom: { value: c.room ?? 0 }, uPush: { value: c.push ?? 0 }, uDye: { value: new THREE.Color(c.dye ?? "#fff") }, uMix: { value: c.dye ? 1 - (c.keep ?? 0) : 0 }, uMean: { value: map ? brightness(map, shape) : 1 }, uCut: { value: c.cut ?? -9 }, uShaft: { value: c.shaft ?? 9 }, uWaist: { value: c.waist ?? 9 }, uCeil: { value: c.ceil ?? 9 }, uFlat: { value: c.flat ? 1 : 0 }, uPrint: { value: print?.map ?? null }, uPrintBox: { value: new THREE.Vector4(...(print?.box ?? [0, 0, 1, 1])) }, uHasPrint: { value: print ? 1 : 0 } };
  m.userData.u = u;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 tight; uniform float uPress; uniform float uPush; uniform float uRoom; uniform float uShaft; uniform float uWaist; varying float vRestY; varying vec3 vRest; varying vec3 vRestN;").replace("#include <begin_vertex>", "vec3 transformed = mix(position, tight, max(max(uPress, smoothstep(uShaft, uShaft + .05, position.y)), smoothstep(uWaist - .1, uWaist - .03, position.y) * .95)); transformed += normalize(normal) * uRoom * smoothstep(0., .25, abs(position.y - .02)) * (1. - uPress) * (1. - smoothstep(uWaist - .13, uWaist - .04, position.y)); vRestY = position.y; vRest = position; vRestN = normal;").replace("#include <project_vertex>", "#include <project_vertex>\nvec4 back = projectionMatrix * (mvPosition - vec4(0., 0., uPush, 0.)); gl_Position.z = back.z / back.w * gl_Position.w;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform vec3 uDye; uniform float uMix; uniform float uMean; uniform float uCut; uniform float uFlat; uniform float uCeil; uniform float uHasPrint; uniform sampler2D uPrint; uniform vec4 uPrintBox; varying float vRestY; varying vec3 vRest; varying vec3 vRestN;`).replace("#include <map_fragment>", `#include <map_fragment>\nif (vRestY < uCut || vRestY > uCeil) discard;\nif (uFlat > .5) diffuseColor = vec4(vec3(uMean), 1.);
{ float l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)) / uMean; diffuseColor.rgb = mix(diffuseColor.rgb, uDye * clamp(pow(max(l, 0.0001), .8), .12, 1.9), uMix);
  if (uHasPrint > .5 && vRestN.z > .05) { vec2 p = (vRest.xy - uPrintBox.xy) / uPrintBox.zw; vec4 t = texture2D(uPrint, p); vec2 e = smoothstep(vec2(0.), vec2(.1), p) * smoothstep(vec2(0.), vec2(.1), 1. - p); diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb / max(t.a, .01) * clamp(l, .6, 1.2), e.x * e.y * smoothstep(.6, .98, t.a) * smoothstep(.05, .35, normalize(vRestN).z)); } }`);
  };
  m.customProgramCacheKey = () => "cloth"; return m;
}
