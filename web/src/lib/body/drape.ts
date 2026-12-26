"use client";
import * as THREE from "three";
import { canvas } from "../client";
import { outline } from "../fitting/render";
import { bottomMap, guessAnchors, type P, type Skel, topMap } from "../fitting/warp";
import type { Anchors, Category } from "../items";
import { fromOutline } from "../studio/outline";
import type { Points } from "../studio/points";
import { fitBottom, fitTop, type Fitted } from "./fit";
import { geometry, manifest, type Who } from "./load";
/** The owner's own picture of a garment, to be laid over the 3D shape. */
export type Photo = { src: string; category: Category; type: string; anchors: Anchors | null; /** Repeating cloth, such as checks, also covers the back. */ all: boolean; /** Where the 3D shape is cut off, for shorts and coats. */ hem?: number; /** Points set in the editor, as shares of the picture. */ points?: Points | null; fit?: string };
export type Draped = { map: THREE.Texture; shape: THREE.BufferGeometry; fitted?: Fitted; patch?: [number, number, number, number] };
const picture = (c: HTMLCanvasElement) => { const map = new THREE.CanvasTexture(bleed(c)); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return map; };
const SHORT = ["T-shirt", "Polo shirt", "Inner layer", "Shorts"];
/** Continues the cloth past its own edge, so the 3D shape never shows an empty spot. The outermost pixels often hold some background and are left out. */
export function bleed(c: HTMLCanvasElement, edge?: number) {
  const W = c.width, H = c.height, inner = canvas(W, H), g = inner.getContext("2d")!, r = edge ?? Math.max(2, Math.round(Math.max(W, H) / 260)), out = canvas(W, H), o = out.getContext("2d")!; g.drawImage(c, 0, 0); g.globalCompositeOperation = "destination-in"; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) g.drawImage(c, x * r, y * r);
  // Every empty spot takes the average of the nearest cloth: smaller and smaller copies are made, then filled in from the smallest up.
  const f = Math.min(1, 256 / Math.max(W, H)); let w = Math.max(1, Math.round(W * f)), h = Math.max(1, Math.round(H * f)); const s = canvas(w, h), q = s.getContext("2d", { willReadFrequently: true })!; q.imageSmoothingQuality = "high"; q.drawImage(inner, 0, 0, w, h); const px = q.getImageData(0, 0, w, h), all: { w: number; h: number; v: Float32Array }[] = [];
  let v = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { const a = px.data[i * 4 + 3] > 200 ? 1 : 0; for (let k = 0; k < 3; k++) v[i * 4 + k] = px.data[i * 4 + k] * a; v[i * 4 + 3] = a; } all.push({ w, h, v });
  while (w > 1 || h > 1) { const W2 = Math.ceil(w / 2), H2 = Math.ceil(h / 2), n = new Float32Array(W2 * H2 * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) n[((y >> 1) * W2 + (x >> 1)) * 4 + k] += v[(y * w + x) * 4 + k]; for (let i = 0; i < n.length; i += 4) if (n[i + 3] > 1) { const m = n[i + 3]; for (let k = 0; k < 4; k++) n[i + k] /= m; } w = W2; h = H2; v = n; all.push({ w, h, v }); }
  for (let l = all.length - 1; l >= 0; l--) { const c = all[l], up = all[l + 1]; for (let i = 0; i < c.w * c.h; i++) { const a = c.v[i * 4 + 3]; if (a >= 1) continue; if (!up) { if (a) for (let k = 0; k < 3; k++) c.v[i * 4 + k] /= a; continue; } const x = i % c.w, y = (i / c.w) | 0, fx = Math.max(0, x / 2 - 0.25), fy = Math.max(0, y / 2 - 0.25), x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(up.w - 1, x0 + 1), y1 = Math.min(up.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0; for (let k = 0; k < 3; k++) c.v[i * 4 + k] += (1 - a) * ((up.v[(y0 * up.w + x0) * 4 + k] * (1 - tx) + up.v[(y0 * up.w + x1) * 4 + k] * tx) * (1 - ty) + (up.v[(y1 * up.w + x0) * 4 + k] * (1 - tx) + up.v[(y1 * up.w + x1) * 4 + k] * tx) * ty); c.v[i * 4 + 3] = 1; } }
  for (let i = 0; i < px.width * px.height; i++) { for (let k = 0; k < 3; k++) px.data[i * 4 + k] = all[0].v[i * 4 + k]; px.data[i * 4 + 3] = 255; } q.putImageData(px, 0, 0); o.imageSmoothingQuality = "high"; o.drawImage(s, 0, 0, W, H); o.drawImage(inner, 0, 0); return out;
}
/** Softens the dark crease between a sleeve and the body. The 3D shape has a real gap there, so a printed one would look like a tear. */
export function uncrease(c: HTMLCanvasElement, sides: [P, P][], width: number) {
  const W = c.width, H = c.height, g = c.getContext("2d", { willReadFrequently: true })!, im = g.getImageData(0, 0, W, H), d = im.data, w = Math.max(2, Math.round(W / 40)), h = Math.max(2, Math.round(H / 40)), s = canvas(w, h), q = s.getContext("2d")!, b = canvas(W, H), o = b.getContext("2d", { willReadFrequently: true })!; q.imageSmoothingQuality = "high"; q.drawImage(c, 0, 0, w, h); o.imageSmoothingQuality = "high"; o.drawImage(s, 0, 0, W, H);
  const near = o.getImageData(0, 0, W, H).data, lum = (a: Uint8ClampedArray, i: number) => a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11, ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const [a, z] of sides) { const dx = z[0] - a[0], dy = z[1] - a[1] || 1; for (let y = Math.max(0, Math.round(a[1] - H * 0.04)); y < H; y++) { const mid = a[0] + (dx * (y - a[1])) / dy; for (let x = Math.max(0, Math.round(mid - width * 1.6)); x < Math.min(W, mid + width * 1.6); x++) { const i = (y * W + x) * 4; if (d[i + 3] < 200 || near[i + 3] < 60) continue; const n = lum(near, i), t = (1 - ease(0.93, 1.6, Math.abs(x - mid) / width)) * (1 - ease(0.68, 0.94, lum(d, i) / (n || 1))); if (t > 0) for (let k = 0; k < 3; k++) d[i + k] += (near[i + k] * 0.96 - d[i + k]) * t; } } }
  g.putImageData(im, 0, 0);
}
/** The front outline of the 3D garment, read the same way as a photo, so the same points can be found on both. */
function flat(g: THREE.BufferGeometry, hem: number) {
  const p = g.attributes.position, ix = g.index!.array, K = 400; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < hem) continue; x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const c = canvas((x1 - x0) * K, (y1 - y0) * K), q = c.getContext("2d")!, at = (i: number) => [(p.getX(i) - x0) * K, (y1 - p.getY(i)) * K] as const; q.beginPath(); for (let i = 0; i < ix.length; i += 3) { q.moveTo(...at(ix[i])); q.lineTo(...at(ix[i + 1])); q.lineTo(...at(ix[i + 2])); q.closePath(); } q.fill(); q.lineWidth = 2; q.lineJoin = "round"; q.stroke(); return { c, x0, y1, K };
}
const points = (a: Anchors, w: number, h: number): Skel => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, [v[0] * w, v[1] * h] as P]));
const kept = new Map<string, Promise<Draped>>();
/** Points on the garment: the ones set in the editor, or a reading of its outline when nobody has set them yet. */
const NEED = { top: ["shL", "shR", "uaL", "uaR", "hemL", "hemR", "hemF", "neckL", "neckR", "neckF", "elL", "elR", "coL", "ciL", "coR", "ciR"], bottom: ["waistL", "waistR", "crotch", "koL", "kiL", "kiR", "koR", "hoL", "hiL", "hiR", "hoR"] };
function marks(kind: "top" | "bottom", c: HTMLCanvasElement, set?: Points | null): Points | null {
  const own = set && NEED[kind].every(k => set[k]) ? set : null; let on = own;
  if (!on) { const k = 220 / Math.max(c.width, c.height), w = Math.max(8, Math.round(c.width * k)), h = Math.max(8, Math.round(c.height * k)), s = canvas(w, h), g = s.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 128 ? 1 : 0; on = fromOutline(kind, { w, h, on: m }); }
  return on && Object.fromEntries(Object.entries(on).map(([k, v]) => [k, [v[0] * c.width, v[1] * c.height] as P]));
}
/** An even piece of the cloth, away from prints, zips and edges. It covers the back, where the photo shows nothing. Given as x, y, width and height, in shares of the picture. */
export function plainPatch(c: HTMLCanvasElement): [number, number, number, number] {
  const N = 48, w = canvas(N, N), g = w.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, S = 8; let best = Infinity, at = [20, 24];
  for (let y = 4; y < N - S - 2; y++) for (let x = 2; x < N - S - 2; x++) { let n = 0; const m = [0, 0, 0], q = [0, 0, 0]; for (let j = -1; j <= S; j++) for (let i = -1; i <= S; i++) { const o = ((y + j) * N + x + i) * 4; if (d[o + 3] < 250) { n = -1e9; break; } n++; for (let k = 0; k < 3; k++) { m[k] += d[o + k]; q[k] += d[o + k] ** 2; } } if (n < 0) continue; const v = [0, 1, 2].reduce((t, k) => t + q[k] / n - (m[k] / n) ** 2, 0); if (v < best) { best = v; at = [x, y]; } }
  return [at[0] / N, 1 - (at[1] + S) / N, S / N, S / N];
}
/** The 3D shape with a place on the photo for every point of it. */
export function drape(ph: Photo, model: string, who: Who) {
  const key = JSON.stringify([ph, model, who]), had = kept.get(key); if (had) { kept.delete(key); kept.set(key, had); return had; }
  const job = (async () => {
    const im = await new THREE.ImageLoader().loadAsync(ph.src), k = Math.min(1, 1024 / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height);
    const g = await geometry(`${model}.${who}`); if (ph.category === "tops" && ph.hem == null) { const on = marks("top", c, ph.points); if (on && !SHORT.includes(ph.type) && !ph.all) uncrease(c, [[on.shL, on.uaL], [on.shR, on.uaR], [on.uaL, on.hemL], [on.uaR, on.hemR], [on.uaL, on.ciL], [on.uaR, on.ciR]], (on.hemR[0] - on.hemL[0]) * 0.1); const fitted = on && fitTop(g, await geometry(`body.${who}`), await manifest(), who, on, ph.fit ?? "regular", [c.width, c.height]); if (fitted) return { map: picture(c), shape: fitted.shape, fitted, patch: plainPatch(c) }; }
    if (ph.category === "bottoms") { const on = marks("bottom", c, ph.points), shape = on && fitBottom(g, on, [c.width, c.height]); if (shape) return { map: picture(c), shape }; }
    const kind = ph.category === "bottoms" ? "bottom" : "top", short = SHORT.includes(ph.type), read = (x: HTMLCanvasElement) => { const o = outline(x), a = guessAnchors(kind, short, o.row, o.more); return Object.fromEntries(Object.entries(a).map(([n, v]) => [n, [(o.bounds.x + v[0] * o.bounds.w) / x.width, (o.bounds.y + v[1] * o.bounds.h) / x.height]])) as Anchors; };
    const f = flat(g, ph.hem ?? -9), S = points(read(f.c), f.c.width, f.c.height), bones = kind === "top" && !short ? (await manifest()).people[who].bones : [], D = points({ ...read(c), ...ph.anchors }, c.width, c.height), p = g.attributes.position, uv = new Float32Array(p.count * 3), look = g.attributes.normal;
    // The 3D sleeves follow the arm bones, so elbow and cuff are known exactly. Only the photo has to be searched for them.
    for (const [b, n] of [["lowerarm01", "Elbow"], ["wrist", "Wrist"]]) for (const [side, k] of [["R", "l"], ["L", "r"]]) { const at = bones.find(x => x.name === `${b}.${side}`)?.at; if (at) S[k + n] = [(at[0] - f.x0) * f.K, (f.y1 - at[1]) * f.K]; }
    if (kind === "top" && !short && !ph.all) uncrease(c, [[D.lShoulder, D.lHip], [D.rShoulder, D.rHip]], (D.rHip[0] - D.lHip[0]) * 0.13);
    // The photo's body side is often the dark crease under a sleeve, so the 3D body stops just inside it.
    if (kind === "top" && !short) for (const [a, b] of [["lHip", "rHip"], ["lShoulder", "rShoulder"]]) { const l = D[a], r = D[b], t = 0.03; D[a] = [l[0] + (r[0] - l[0]) * t, l[1] + (r[1] - l[1]) * t]; D[b] = [r[0] - (r[0] - l[0]) * t, r[1] - (r[1] - l[1]) * t]; }
    const to = kind === "top" ? topMap(S, D) : bottomMap(S, D);
    for (let i = 0; i < p.count; i++) { const q = to([(p.getX(i) - f.x0) * f.K, (f.y1 - p.getY(i)) * f.K]).p; uv[i * 3] = q[0] / c.width; uv[i * 3 + 1] = 1 - q[1] / c.height; uv[i * 3 + 2] = look.getZ(i); }
    const shape = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) shape.setAttribute(n, a); shape.setAttribute("photo", new THREE.BufferAttribute(uv, 3)); shape.setIndex(g.index); shape.boundingSphere = g.boundingSphere;
    return { map: picture(c), shape };
  })(); job.catch(() => kept.delete(key)); kept.set(key, job); if (kept.size > 24) { const [old, was] = kept.entries().next().value!; kept.delete(old); was.then(w => w.map.dispose(), () => {}); } return job;
}
