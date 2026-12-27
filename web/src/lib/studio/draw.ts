import { canvas } from "../client";
import type { Item } from "../items";
import { path } from "./cut";
import { kindOf, type P, type Points } from "./points";
import { type Map2, type Part, parts, pushed } from "./warp";
/** How one garment sits on one photo. Points are fractions of the photo, so they fit it at any size. */
export type Place = { to: Points; shadow: number; light: number; depth: number; arms: boolean; neck: boolean; /** Places pushed by hand: from, how far, and how wide. */ push?: { at: P; by: P; r: number }[]; hide?: { size: number; pts: P[] }[] };
export const DEFAULTS = { shadow: 0.5, light: 0, depth: 0.35, arms: true, neck: true };
export type Person = { w: number; h: number; photo: HTMLCanvasElement; points: Points; /** Skin that stays in front of clothes. */ arms: HTMLCanvasElement | null; head: HTMLCanvasElement | null; /** The whole body, where shadows may fall. */ body: HTMLCanvasElement | null; /** Pieces of empty studio that replace what the person wears underneath. */ clear?: { shoes?: HTMLCanvasElement; top?: HTMLCanvasElement } };
/** A garment picture with its points as fractions of the picture. */
export type Cloth = { item: Item; pic: HTMLCanvasElement; from: Points; single: boolean; place: Place; /** Worn open, so the layer below shows down the front. */ open?: boolean; /** Tucked under the next top: only what a jacket or jumper leaves free is drawn, with this much of the hem, as a part of the height. */ under?: number };
const px = (p: Points, w: number, h: number): Points => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [v[0] * w, v[1] * h] as P]));
export const shape = (w: number, h: number, polys: P[][], less: P[][] = [], soft = 1, /** Pixels taken off all round, so no rim of background comes along. */ inset = 0): HTMLCanvasElement => { const c = canvas(w, h), g = c.getContext("2d")!; for (const p of polys) { path(g, p); g.fill(); } g.globalCompositeOperation = "destination-out"; if (inset) { g.lineWidth = inset * 2; for (const p of polys) { path(g, p); g.stroke(); } } for (const p of less) { path(g, p); g.fill(); } return soft ? blur(c, soft) : c; };
/** Softens by drawing small and large again. It works in every browser, unlike the canvas blur filter. */
export function blur(c: HTMLCanvasElement, r: number): HTMLCanvasElement { let k = 1 / Math.max(1, r), a = c; const o = canvas(c.width, c.height), g = o.getContext("2d")!; if (r <= 1.5) { for (const [x, y] of [[0, 0], [r / 2, 0], [-r / 2, 0], [0, r / 2], [0, -r / 2]]) { g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.2; g.drawImage(c, x, y); } return o; } while (k < 0.5) { const s = canvas(a.width / 2, a.height / 2); s.getContext("2d")!.drawImage(a, 0, 0, s.width, s.height); a = s; k *= 2; } const s = canvas(a.width * k, a.height * k), q = s.getContext("2d")!; q.imageSmoothingQuality = "high"; q.drawImage(a, 0, 0, s.width, s.height); g.imageSmoothingQuality = "high"; g.drawImage(s, 0, 0, o.width, o.height); return o; }
/** Empty studio in the given shapes, taken from the picture to the left and right of them. */
export function empty(photo: HTMLCanvasElement, polys: P[][], grow = 5): HTMLCanvasElement {
  const w = photo.width, h = photo.height, m = canvas(w, h), q = m.getContext("2d", { willReadFrequently: true })!; q.lineWidth = grow * 2; q.lineJoin = "round"; for (const p of polys) { path(q, p); q.fill(); q.stroke(); } const a = q.getImageData(0, 0, w, h).data, o = canvas(w, h), g = o.getContext("2d", { willReadFrequently: true })!; g.drawImage(photo, 0, 0); const im = g.getImageData(0, 0, w, h), d = im.data, s = d.slice();
  const avg = (x: number, y: number, dir: number, k: number) => { let t = 0; for (let i = 0; i < 10; i++) t += s[(y * w + Math.min(w - 1, Math.max(0, x + dir * i))) * 4 + k]; return t / 10; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!a[(y * w + x) * 4 + 3]) continue; let e = x; while (e < w && a[(y * w + e) * 4 + 3]) e++; const L = [0, 1, 2].map(k => avg(x - 1, y, -1, k)), R = [0, 1, 2].map(k => avg(e, y, 1, k)); for (let i = x; i < e; i++) { const t = (i - x + 1) / (e - x + 1); for (let k = 0; k < 3; k++) d[(y * w + i) * 4 + k] = L[k] + (R[k] - L[k]) * t; } x = e; }
  g.putImageData(im, 0, 0); g.globalCompositeOperation = "destination-in"; g.drawImage(blur(m, 3), 0, 0); return o;
}
function triangle(g: CanvasRenderingContext2D, im: CanvasImageSource, a: P, b: P, c: P, A: P, B: P, C: P) {
  const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (!det || Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) < 0.05) return;
  const m = (i: 0 | 1) => { const p = B[i] - A[i], q = C[i] - A[i], x = (p * (c[1] - a[1]) - q * (b[1] - a[1])) / det, y = (q * (b[0] - a[0]) - p * (c[0] - a[0])) / det; return [x, y, A[i] - x * a[0] - y * a[1]]; }, X = m(0), Y = m(1);
  // Drawn slightly larger than it is, so no hairline shows between neighbours.
  const cx = (A[0] + B[0] + C[0]) / 3, cy = (A[1] + B[1] + C[1]) / 3, grow = (p: P): P => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * 0.9, p[1] + (dy / l) * 0.9]; };
  g.save(); path(g, [grow(A), grow(B), grow(C)]); g.clip(); g.transform(X[0], Y[0], X[1], Y[1], X[2], Y[2]); g.drawImage(im, 0, 0); g.restore();
}
function mesh(g: CanvasRenderingContext2D, im: HTMLCanvasElement, part: Part, nudge: Map2) {
  let s: P[] = part.grid?.from ?? [], t: P[] = part.grid?.to ?? [], n = part.grid?.n ?? 0; if (!n) { n = 15; for (let j = 0; j <= 20; j++) for (let i = 0; i < n; i++) { const p: P = [(im.width * i) / (n - 1), (im.height * j) / 20]; s.push(p); t.push(part.map(p)); } }
  t = t.map(nudge); s = s.slice(); for (let a = 0; a + n < s.length; a++) { if (a % n === n - 1) continue; const b = a + 1, c = a + n, d = c + 1; triangle(g, im, s[a], s[b], s[c], t[a], t[b], t[c]); triangle(g, im, s[b], s[d], s[c], t[b], t[d], t[c]); }
}
export type Layers = { torso: HTMLCanvasElement; /** The front before it was opened. */ shut: HTMLCanvasElement;  /** Where the points came to lie. */ at: Points; arms: HTMLCanvasElement | null; /** The skin that long sleeves hide. */ hides: P[][]; /** How far down the body covers short sleeves. */ over: number };
/** One garment bent into place, before it meets the others. Sleeves are kept apart, because arms go in front of the body. */
export function layer(p: Person, c: Cloth): Layers {
  const { pic, place: L } = c, W = pic.width, H = pic.height, S = px(c.from, W, H), D = px(L.to, p.w, p.h), kind = kindOf(c.item), nudge = pushed((L.push ?? []).map(e => ({ at: [e.at[0] * p.w, e.at[1] * p.h], by: [e.by[0] * p.w, e.by[1] * p.h], r: e.r * p.w })));
  const plane = (list: ReturnType<typeof parts>) => {
    const o = canvas(p.w, p.h), g = o.getContext("2d")!; g.imageSmoothingQuality = "high";
    for (const t of list) {
      const s = canvas(W, H), q = s.getContext("2d")!; q.drawImage(pic, 0, 0); if (t.cut) { q.globalCompositeOperation = "destination-in"; path(q, t.cut); q.fill(); } if (t.less) { q.globalCompositeOperation = "destination-out"; for (const l of t.less) { path(q, l); q.fill(); } }
      const one = canvas(p.w, p.h), z = one.getContext("2d")!; z.imageSmoothingQuality = "high"; mesh(z, s, t, nudge); if (list.length > 1 && g) shadowOn(g, one, L.shadow * 0.5, 5); shade(one, L); g.drawImage(one, 0, 0);
    }
    const g2 = o.getContext("2d")!; g2.globalCompositeOperation = "destination-out"; g2.lineCap = g2.lineJoin = "round"; for (const h of L.hide ?? []) { g2.lineWidth = h.size * p.w; g2.beginPath(); h.pts.forEach((q, i) => (i ? g2.lineTo(q[0] * p.w, q[1] * p.h) : g2.moveTo(q[0] * p.w, q[1] * p.h))); if (h.pts.length === 1) g2.lineTo(h.pts[0][0] * p.w + 0.1, h.pts[0][1] * p.h); g2.stroke(); }
    if (p.head && L.neck) {
      // The neck stays in front of the back of the collar and behind the front of it.
      const inside = pic.getContext("2d", { willReadFrequently: true })!.getImageData(Math.round((S.neckL?.[0] + S.neckR?.[0]) / 2) || 0, Math.round((S.neckL?.[1] + S.neckR?.[1]) / 4 + S.neckF?.[1] / 2) || 0, 1, 1).data[3] > 128;
      if (kind === "top" && inside) { const hole = canvas(p.w, p.h), q = hole.getContext("2d")!, a = D.neckL, b = D.neckR, f = D.neckF, up = Math.abs(b[0] - a[0]) * 1.2; q.beginPath(); q.moveTo(a[0], a[1] - up); q.lineTo(...a); q.quadraticCurveTo(a[0] + (f[0] - a[0]) * 0.2, f[1], f[0], f[1]); q.quadraticCurveTo(b[0] + (f[0] - b[0]) * 0.2, f[1], b[0], b[1]); q.lineTo(b[0], b[1] - up); q.closePath(); q.fill(); q.globalCompositeOperation = "destination-in"; q.drawImage(p.body ?? p.head, 0, 0); g2.drawImage(hole, 0, 0); }
      if (kind !== "flat") g2.drawImage(p.head, 0, 0, p.w, p.points.chin[1], 0, 0, p.w, p.points.chin[1]);
    }
    return o;
  }, ps = parts(kind, S, D, W, H, c.single);
  const shut = plane(ps.filter(t => !t.arm)), torso = c.open && kind === "top" ? opened(shut, D) : shut, sleeves = ps.filter(t => t.arm); return { torso, shut, at: D, arms: sleeves.length ? plane(sleeves) : null, over: kind === "top" && Math.max(D.ciL[1], D.ciR[1]) < Math.min(p.points.elL[1], p.points.elR[1]) ? Math.min(D.ciL[1], D.ciR[1]) : 0, hides: sleeves.length ? ["L", "R"].map(s => { const a = D["co" + s], b = D["ci" + s], n: P = [(b[0] - a[0]) * 0.6, (b[1] - a[1]) * 0.6], o: P = [a[0] - n[0], a[1] - n[1]], i: P = [b[0] + n[0], b[1] + n[1]], y = D["sh" + s][1] - p.h * 0.05; return [o, i, [i[0], y], [o[0], y]] as P[]; }) : [] };
}
/** What still shows of a top under another one: the part behind its front, the neck, and the hem below it. */
function tucked(p: Person, l: { cloth: Cloth; layers: Layers }, over: Layers) {
  const o = canvas(p.w, p.h), g = o.getContext("2d")!, D = over.at, w = Math.abs(D.neckR[0] - D.neckL[0]), hem = Math.min(D.hemL[1], D.hemR[1], D.hemF[1]) - p.h * 0.03, x = Math.min(D.hemL[0], D.hemR[0]) + p.w * 0.008;
  g.drawImage(over.shut, 0, 0); path(g, [[D.neckL[0] - w * 0.1, 0], [D.neckR[0] + w * 0.1, 0], [D.neckR[0], D.neckF[1]], [D.neckL[0], D.neckF[1]]]); g.fill(); g.fillRect(x, hem, Math.abs(D.hemR[0] - D.hemL[0]) - p.w * 0.016, p.h * (0.03 + l.cloth.under!) + Math.max(0, D.hemF[1] - hem - p.h * 0.03)); g.globalCompositeOperation = "source-in"; g.drawImage(l.layers.torso, 0, 0); return o;
}
/** The part of long sleeves that comes out below the cuffs of the top over them. */
function cuffs(p: Person, arms: HTMLCanvasElement, over: Layers) {
  const o = canvas(p.w, p.h), g = o.getContext("2d")!, D = over.at; for (const s of ["L", "R"]) { const a = D["co" + s], b = D["ci" + s], n: P = [(b[0] - a[0]) * 0.02, (b[1] - a[1]) * 0.02], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, way = s === "L" ? 1 : -1, d: P = [(-(b[1] - a[1]) / m) * way, ((b[0] - a[0]) / m) * way], at = (q: P, e: number, k: number): P => [q[0] + n[0] * e + d[0] * k, q[1] + n[1] * e + d[1] * k]; path(g, [at(a, -1, -6), at(b, 1, -6), at(b, 1, p.h * 0.2), at(a, -1, p.h * 0.2)]); g.fill(); }
  g.globalCompositeOperation = "source-in"; g.drawImage(arms, 0, 0); return o;
}
/** Opens the front of a jacket: each half is pushed towards its side, a little at the collar and more at the hem. */
function opened(c: HTMLCanvasElement, D: Points) {
  const o = canvas(c.width, c.height), g = o.getContext("2d")!, wide = Math.abs(D.hemR[0] - D.hemL[0]), y0 = Math.min(D.neckL[1], D.neckR[1]), y1 = D.neckF[1], y2 = D.hemF[1], left = Math.max(0, Math.min(D.hemL[0], D.uaL[0]) - wide * 0.12), right = Math.min(c.width, Math.max(D.hemR[0], D.uaR[0]) + wide * 0.12);
  for (let y = 0; y < c.height; y++) {
    const t = Math.max(0, (y - y1) / Math.max(1, y2 - y1)), x = D.neckF[0] + (D.hemF[0] - D.neckF[0]) * Math.min(1, t), gap = wide * (y < y1 ? 0.09 * Math.max(0, (y - y0) / Math.max(1, y1 - y0)) : 0.09 + 0.12 * Math.min(1.1, t));
    if (gap < 0.5) { g.drawImage(c, 0, y, c.width, 1, 0, y, c.width, 1); continue; }
    g.drawImage(c, 0, y, left, 1, 0, y, left, 1); g.drawImage(c, left, y, x - left, 1, left, y, x - gap - left, 1); g.drawImage(c, x, y, right - x, 1, x + gap, y, right - x - gap, 1); g.drawImage(c, right, y, c.width - right, 1, right, y, c.width - right, 1);
  }
  return o;
}
/** Light by hand: brighter or darker, and a softer edge that turns away from the light so flat pictures look round. */
function shade(c: HTMLCanvasElement, L: Place) {
  const g = c.getContext("2d")!; g.globalCompositeOperation = "source-atop"; if (L.light) { g.globalAlpha = Math.min(0.6, Math.abs(L.light) * 0.6); g.globalCompositeOperation = "source-atop"; g.fillStyle = L.light > 0 ? "#fff" : "#000"; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 1; }
  if (L.depth) { const e = canvas(c.width, c.height), q = e.getContext("2d")!; q.fillStyle = "#0a0806"; q.fillRect(0, 0, e.width, e.height); q.globalCompositeOperation = "destination-out"; const s = blur(c, c.width * 0.018); q.drawImage(s, 0, 0); q.drawImage(s, 0, 0); g.globalAlpha = L.depth * 0.75; g.drawImage(e, 0, 0); g.globalAlpha = 1; }
  g.globalCompositeOperation = "source-over";
}
/** A soft shadow that only falls on what is already there. */
function shadowOn(g: CanvasRenderingContext2D, over: HTMLCanvasElement, strength: number, r: number, body?: HTMLCanvasElement | null) {
  if (!strength) return; const s = canvas(over.width, over.height), q = s.getContext("2d")!; q.drawImage(blur(over, r), 0, r * 0.75); q.globalCompositeOperation = "source-in"; q.fillStyle = "#0c0805"; q.fillRect(0, 0, s.width, s.height); if (body) { q.globalCompositeOperation = "destination-in"; q.drawImage(body, 0, 0); }
  g.save(); if (!body) g.globalCompositeOperation = "source-atop"; g.globalAlpha = strength; g.drawImage(s, 0, 0); g.restore();
}
/** Shoes stand on the floor, so their shadow falls there and not on the body. */
function ground(g: CanvasRenderingContext2D, over: HTMLCanvasElement, k: number, r: number) { const s = canvas(over.width, over.height), q = s.getContext("2d")!; q.drawImage(blur(over, r), 0, r * 0.7); q.globalCompositeOperation = "source-in"; q.fillStyle = "#1a1f22"; q.fillRect(0, 0, s.width, s.height); g.save(); g.globalAlpha = k * 0.7; g.drawImage(s, 0, 0); g.restore(); }
/** Puts the person and the garments together, from the inside out. `list` is in the order of the layers. */
export function compose(p: Person, list: { cloth: Cloth; layers: Layers }[], /** Only the person, without the studio around them. */ alone = false): HTMLCanvasElement {
  const o = canvas(p.w, p.h), g = o.getContext("2d")!; g.drawImage(p.photo, 0, 0);
  const kinds = list.map(l => kindOf(l.cloth.item)); if (p.clear?.shoes && kinds.includes("shoes")) g.drawImage(p.clear.shoes, 0, 0); if (p.clear?.top && kinds.includes("top")) g.drawImage(p.clear.top, 0, 0);
  const solid = canvas(p.w, p.h), q = solid.getContext("2d")!; if (p.body) q.drawImage(p.body, 0, 0); q.globalCompositeOperation = "destination-out"; if (p.clear?.shoes && kinds.includes("shoes")) q.drawImage(p.clear.shoes, 0, 0); if (p.clear?.top && kinds.includes("top")) q.drawImage(p.clear.top, 0, 0); q.globalCompositeOperation = "source-over";
  const put = (c: HTMLCanvasElement, k: number, floor = false) => { if (floor) ground(g, c, k, p.w * 0.006); else shadowOn(g, c, k, p.w * 0.009, solid); g.drawImage(c, 0, 0); q.drawImage(c, 0, 0); }, skin = () => { if (!p.arms) return; const a = canvas(p.w, p.h), z = a.getContext("2d")!; z.drawImage(p.photo, 0, 0); z.globalCompositeOperation = "destination-in"; z.drawImage(p.arms, 0, 0); z.globalCompositeOperation = "destination-out"; for (const l of list) for (const h of l.layers.hides) { path(z, h); z.fill(); } put(a, 0.3); };
  // A garment over another one casts a wider shadow on it, and its edge catches a little light. So two dark layers stay two layers.
  const apart = (c: HTMLCanvasElement) => { for (const [r, k] of [[0.007, 0.55], [0.018, 0.5]]) shadowOn(g, c, k, p.w * r, solid); const e = canvas(p.w, p.h), z = e.getContext("2d")!, d = p.w / 900; for (const [x, y] of [[d, 0], [-d, 0], [0, d]]) z.drawImage(c, x, y); z.globalCompositeOperation = "source-in"; z.fillStyle = "#cfcac2"; z.fillRect(0, 0, e.width, e.height); z.globalCompositeOperation = "destination-in"; z.drawImage(solid, 0, 0); g.globalAlpha = 0.26; g.drawImage(e, 0, 0); g.globalAlpha = 1; };
  const front = list.filter(l => !l.cloth.place.arms), back = list.filter(l => l.cloth.place.arms);
  const outer = back.findLast(l => l.layers.arms);
  // The sleeves of an inner top go on before the next top, so they never lie over its front. Where its sleeves cover them they are left out.
  for (const l of back) { const over = l.cloth.under != null ? back.slice(back.indexOf(l) + 1).find(o => o.layers.arms) : undefined; const onTop = kindOf(l.cloth.item) === "top" && back.slice(0, back.indexOf(l)).some(o => o.cloth.under != null); if (onTop) { apart(l.layers.torso); } put(over ? tucked(p, l, over.layers) : l.layers.torso, l.cloth.place.shadow, kindOf(l.cloth.item) === "shoes"); if (l.layers.arms && l !== outer && !over) { const t = canvas(p.w, p.h), z = t.getContext("2d")!; z.drawImage(l.layers.arms, 0, 0); z.globalCompositeOperation = "destination-out"; for (const h of outer!.layers.hides) { path(z, h); z.fill(); } put(t, l.cloth.place.shadow); } } if (back.length) skin();
  if (outer) { for (const l of back) if (l !== outer && l.cloth.under != null && l.layers.arms) put(cuffs(p, l.layers.arms, outer.layers), 0.5); if (back.some(l => l.cloth.under != null)) apart(outer.layers.arms!); put(outer.layers.arms!, outer.cloth.place.shadow); if (outer.layers.over) { const t = canvas(p.w, p.h); t.getContext("2d")!.drawImage(outer.layers.torso, 0, 0, p.w, outer.layers.over, 0, 0, p.w, outer.layers.over); put(t, 0); } }
  for (const l of front) { put(l.layers.torso, l.cloth.place.shadow); if (l.layers.arms) put(l.layers.arms, l.cloth.place.shadow); }
  // The neck of a T-shirt shows inside the collar of the jumper worn over it.
  for (const l of back) if (l.cloth.under != null && l.cloth.item.subcategory === "T-shirt" && l !== outer && !outer?.cloth.open) { const D = l.layers.at, w = Math.abs(D.neckR[0] - D.neckL[0]), t = canvas(p.w, p.h), z = t.getContext("2d")!, a = D.neckL, b = D.neckR, low = D.neckF[1] + w * 0.36; z.beginPath(); z.moveTo(a[0] + w * 0.03, a[1]); z.quadraticCurveTo(a[0] + w * 0.12, low, D.neckF[0], low); z.quadraticCurveTo(b[0] - w * 0.12, low, b[0] - w * 0.03, b[1]); z.closePath(); z.fill(); z.globalCompositeOperation = "source-in"; z.drawImage(l.layers.torso, 0, 0); put(t, 0.35); }
  if (alone) { g.globalCompositeOperation = "destination-in"; g.drawImage(solid, 0, 0); }
  return o;
}
