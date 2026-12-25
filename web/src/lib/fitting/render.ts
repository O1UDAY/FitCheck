import { canvas, loadImage } from "../client";
import { boxOf, MARKS, POINTS, WORN, wornImage } from "../figure";
import { imageOf, slotOf, type Anchors, type Item } from "../items";
import { bodySkeleton, bottomMap, garmentSkeleton, guessAnchors, kindOf, manual, similarity, topMap, type Layer, type Map2, type P, type Pose, type Skel } from "./warp";
export type Pic = { c: HTMLCanvasElement; bounds: { x: number; y: number; w: number; h: number }; guess: Anchors | null; halves: [number, number] | null };
const pics = new Map<string, Promise<Pic>>(), F = Object.fromEntries(Object.entries(POINTS)) as Skel;
/** Where the garment is in its picture, and its left and right edge at any height. */
export function outline(c: HTMLCanvasElement) {
  const g = c.getContext("2d", { willReadFrequently: true })!;
    const d = g.getImageData(0, 0, c.width, c.height).data, on = (x: number, y: number) => d[(y * c.width + x) * 4 + 3] > 90; let x0 = c.width, x1 = 0, y0 = c.height, y1 = 0; const cols = new Uint8Array(c.width);
    for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) if (on(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); cols[x] = 1; }
    if (x1 <= x0) { x0 = 0; y0 = 0; x1 = c.width; y1 = c.height; } const b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, row = (t: number): [number, number] | null => { const y = Math.min(c.height - 1, Math.round(y0 + t * b.h)); let a = -1, z = -1; for (let x = x0; x <= x1; x++) if (on(x, y)) { if (a < 0) a = x; z = x; } return a < 0 ? null : [(a - x0) / b.w, (z - x0) / b.w]; };
    const core = (t: number, at: number): [number, number] | null => { const y = Math.min(c.height - 1, Math.round(y0 + t * b.h)), x = Math.round(x0 + at * b.w); if (!on(x, y)) return row(t); let a = x, z = x; while (a > x0 && on(a - 1, y)) a--; while (z < x1 && on(z + 1, y)) z++; return [(a - x0) / b.w, (z - x0) / b.w]; }, top = (u: number) => { const x = Math.min(x1, Math.max(x0, Math.round(x0 + u * b.w))); let y = y0; while (y < y1 && !on(x, y)) y++; return (y - y0) / b.h; };
    return { bounds: b, row, cols, more: { core, top, tall: b.h / b.w } };
}
/** Loads a garment picture once and reads its outline. */
export function picture(item: Item): Promise<Pic> {
  const src = wornImage(item, imageOf(item)), key = src + item.subcategory; let p = pics.get(key);
  if (!p) { p = (async () => {
    const im = await loadImage(src), k = Math.min(1, 1000 / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0, c.width, c.height);
    const { bounds: b, row, cols, more } = outline(c), { x: x0, y: y0 } = b;
    const kind = kindOf(item), raw = kind === "rigid" ? null : guessAnchors(kind as "top", ["T-shirt", "Polo shirt", "Inner layer", "Shorts"].includes(item.subcategory), row, more), guess = raw && (Object.fromEntries(Object.entries(raw).map(([n, v]) => [n, [(x0 + v[0] * b.w) / c.width, (y0 + v[1] * b.h) / c.height]])) as Anchors);
    // A pair of shoes with a clear gap in the middle can follow each foot on its own.
    let halves: Pic["halves"] = null; for (let x = Math.round((x0 + b.w * 0.35) / 2) * 2; x < x0 + b.w * 0.65; x += 2) if (!cols[x]) { halves = [x, x]; break; }
    return { c, bounds: b, guess, halves };
  })(); p.catch(() => pics.delete(key)); pics.set(key, p); }
  return p;
}
/** The person shown until the user adds a photo. */
export const FORM_POSE: Pose = Object.fromEntries(Object.entries(MARKS.form).map(([k, v]) => [k, [v[0] * 700, v[1] * 1740, 1]])) as Pose;
export async function formPhoto() { const c = canvas(700, 1740), g = c.getContext("2d")!, im = await loadImage("/garments/form.webp"); g.fillStyle = "#e4e2dc"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c; }
export type Body = { W: number; H: number; pose: Pose; mask: { hair: HTMLCanvasElement; hands: HTMLCanvasElement; arms: HTMLCanvasElement } | null };
export function splitMask(m: HTMLImageElement | HTMLCanvasElement, W: number, H: number): Body["mask"] {
  const s = canvas(W, H), g = s.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(m, 0, 0, W, H); const d = g.getImageData(0, 0, W, H);
  const one = (k: number) => { const o = canvas(W, H), q = o.getContext("2d")!, z = q.createImageData(W, H); for (let i = 0; i < d.data.length; i += 4) z.data[i + 3] = Math.min(255, Math.max(0, (d.data[i + k] - 90) * 2.6)); q.putImageData(z, 0, 0); return o; };
  return { hair: one(0), hands: one(1), arms: one(2) };
}
type Part = { x0: number; x1: number; f: (p: P) => { p: P; arm: number } };
/** Works out how one garment picture lies on this body. */
function placement(item: Item, pic: Pic, body: Body): Part[] {
  const D = bodySkeleton(body.pose), { c, bounds: b } = pic, W = c.width, H = c.height, kind = kindOf(item), all = (f: Part["f"]): Part[] => [{ x0: 0, x1: W, f }], still = (m: Map2): Part["f"] => p => ({ p: m(p), arm: 0 });
  if (kind !== "rigid") { const S = garmentSkeleton(item, W, H, pic.guess); if (kind === "top") return all(topMap(S, D)); const ok = ["lKnee", "rKnee", "lAnkle", "rAnkle"].every(k => S[k] && D[k]); return ok ? all(bottomMap(S, D)) : all(still(similarity(S.lHip, S.rHip, D.lHip, D.rHip))); }
  // Rigid pieces are first laid into their place on the studio form, then moved with the matching body part.
  const q = boxOf(item), own = !!item.sample_key, k = own ? 0 : Math.min(q[2] / b.w, q[3] / b.h), slot = slotOf(item), toForm: Map2 = own ? p => [q[0] + (p[0] / W) * q[2], q[1] + (p[1] / H) * q[3]] : p => [q[0] + q[2] / 2 + (p[0] - b.x - b.w / 2) * k, slot === "neck" || slot === "jewellery" || slot === "umbrella" ? q[1] + (p[1] - b.y) * k : q[1] + q[3] / 2 + (p[1] - b.y - b.h / 2) * k], on = (m: Map2) => still(p => m(toForm(p)));
  const scale = Math.hypot(D.rShoulder[0] - D.lShoulder[0], D.rShoulder[1] - D.lShoulder[1]) / 276, hang = (a: P, A: P): Map2 => p => [A[0] + (p[0] - a[0]) * scale, A[1] + (p[1] - a[1]) * scale];
  if (slot === "shoes") {
    const foot = (s: "l" | "r"): Map2 => { const a = F[s + "Ankle"], A = D[s + "Ankle"], T = D[s + "Foot"] ?? A, out = Math.max(-0.35, Math.min(0.35, ((T[0] - A[0]) / (scale * 110)) * 0.5 + (s === "l" ? 0.05 : -0.05))); return p => { const y = p[1] - a[1]; return [A[0] + (p[0] - a[0]) * scale + y * scale * out, A[1] + y * scale]; }; };
    // Sample shoes are photographed from the front with both ankles marked, so each shoe goes straight onto its foot.
    const mark = item.sample_key ? MARKS[WORN[item.sample_key]] : undefined;
    if (mark) { const z = (mark.wide[0] / W) * 735, f = (s: "l" | "r") => { const a = mark[s + "Ankle"], m = foot(s); return still(p => m([F[s + "Ankle"][0] + (p[0] - a[0] * W) * z, F[s + "Ankle"][1] + (p[1] - a[1] * H) * z])); }; return [{ x0: 0, x1: W / 2, f: f("l") }, { x0: W / 2, x1: W, f: f("r") }]; }
    const cut = own ? W / 2 : pic.halves?.[0];
    if (cut) return [{ x0: 0, x1: cut, f: own ? on(foot("l")) : still(p => foot("l")([450 + (p[0] - (b.x + cut) / 2) * k * 1.15, 1690 + (p[1] - b.y - b.h / 2) * k * 1.15])) }, { x0: cut, x1: W, f: own ? on(foot("r")) : still(p => foot("r")([550 + (p[0] - (cut + b.x + b.w) / 2) * k * 1.15, 1690 + (p[1] - b.y - b.h / 2) * k * 1.15])) }];
    // One shoe in the picture is used for both feet, mirrored.
    const z = 125 / b.w; return (["l", "r"] as const).map(s => ({ x0: 0, x1: W, f: still(p => foot(s)([F[s + "Ankle"][0] + (p[0] - b.x - b.w / 2) * z * (s === "l" ? -1 : 1), 1775 + (p[1] - b.y - b.h) * z])) }));
  }
  if (slot === "head" || slot === "eyes") { const l = D.lEar, r = D.rEar; return all(on(l && r ? similarity([425, 155], [575, 155], l, r) : hang([500, 372], [(D.lShoulder[0] + D.rShoulder[0]) / 2, D.lShoulder[1]]))); }
  if (slot === "wrist" || ["Bracelet", "Ring"].includes(item.subcategory)) { const m = similarity(F.rElbow, F.rWrist, D.rElbow, D.rWrist), A = m(F.rWrist), a = (len2(D.rElbow, D.rWrist) / len2(F.rElbow, F.rWrist)); return all(on(p => { const t = m(p); return [A[0] + (t[0] - A[0]) * (scale / a), A[1] + (t[1] - A[1]) * (scale / a)]; })); }
  if (slot === "neck" || slot === "jewellery") { const m = topMap({ lShoulder: F.lShoulder, rShoulder: F.rShoulder, lHip: F.lHip, rHip: F.rHip }, D); return all(on(p => m(p).p)); }
  if (slot === "waist") return all(on(similarity(F.lHip, F.rHip, D.lHip, D.rHip)));
  if (slot === "gloves") { const g = (s: "l" | "r"): Part => ({ x0: 0, x1: W, f: still(p => { const A = D[s + "Wrist"], z = (90 / b.w) * scale; return [A[0] + (p[0] - b.x - b.w / 2) * z * (s === "l" ? 1 : -1), A[1] + (p[1] - b.y) * z]; }) }); return [g("l"), g("r")]; }
  return all(on(slot === "umbrella" ? hang(F.rWrist, D.rWrist) : hang(F.lWrist, D.lWrist)));
}
/** Keeps a covered top inside the one worn over it: it may show at the neck and front opening, at the cuffs and below the hem, and nowhere else. */
export function tuck(under: HTMLCanvasElement, over: HTMLCanvasElement[], body: Body): HTMLCanvasElement {
  const D = bodySkeleton(body.pose), u = len2(D.lShoulder, D.rShoulder), a: P = [(D.lShoulder[0] + D.rShoulder[0]) / 2, (D.lShoulder[1] + D.rShoulder[1]) / 2], b: P = [(D.lHip[0] + D.rHip[0]) / 2, (D.lHip[1] + D.rHip[1]) / 2], L = len2(a, b), d: P = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (p: P, k: number): P => [p[0] + d[0] * k, p[1] + d[1] * k];
  const m = canvas(body.W, body.H), g = m.getContext("2d")!; for (const o of over) g.drawImage(o, 0, 0); g.lineCap = "butt"; const line = (p: P, q: P, w: number) => { g.lineWidth = w; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); };
  line(at(a, -u * 0.6), at(b, u), u * 0.5); line(at(b, u * 0.16), at(b, u * 3), u * 2.4); for (const w of [D.lWrist, D.rWrist]) if (w) { g.beginPath(); g.arc(w[0], w[1], u * 0.2, 0, 7); g.fill(); }
  const c = canvas(body.W, body.H), q = c.getContext("2d")!; q.drawImage(under, 0, 0); q.globalCompositeOperation = "destination-in"; q.drawImage(m, 0, 0); return c;
}
const len2 = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
export type Drawn = { c: HTMLCanvasElement; box: { x: number; y: number; w: number; h: number }; centre: P; unit: number };
export function drawLayer(item: Item, L: Layer, pic: Pic, body: Body): Drawn {
  const out = canvas(body.W, body.H), g = out.getContext("2d", { willReadFrequently: true })!, b = pic.bounds, D = bodySkeleton(body.pose), unit = len2(D.lShoulder, D.rShoulder), NX = 16, NY = 22, parts = placement(item, pic, body);
  const box = { x: Infinity, y: Infinity, w: 0, h: 0 }; let mx = -Infinity, my = -Infinity;
  const meshes = parts.map(part => { const a = Math.max(part.x0, b.x - 2), z = Math.min(part.x1, b.x + b.w + 3), pts: { s: P; p: P; arm: number }[] = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const s: P = [a + ((z - a) * i) / NX, b.y - 2 + ((b.h + 5) * j) / NY], r = part.f(s); pts.push({ s, ...r }); box.x = Math.min(box.x, r.p[0]); box.y = Math.min(box.y, r.p[1]); mx = Math.max(mx, r.p[0]); my = Math.max(my, r.p[1]); } return pts; });
  box.w = mx - box.x || 1; box.h = my - box.y || 1; const centre: P = [box.x + box.w / 2, box.y + box.h / 2], hand = manual(L, centre, box, unit);
  g.imageSmoothingQuality = "high";
  for (const pts of meshes) {
    const tri: [number, number, number, number][] = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, w = pts[a].arm + pts[a + 1].arm + pts[a + NX + 1].arm; tri.push([a, a + 1, a + NX + 1, w], [a + 1, a + NX + 2, a + NX + 1, w]); }
    // Sleeves go last so an arm held in front of the body stays in front.
    tri.sort((x, y) => x[3] - y[3]); const q = pts.map(p => hand(p.p));
    for (const [i, j, k] of tri) draw(g, pic.c, pts[i].s, pts[j].s, pts[k].s, q[i], q[j], q[k]);
  }
  if (body.mask) { g.globalCompositeOperation = "destination-out"; if (L.hair) g.drawImage(body.mask.hair, 0, 0); if (L.hands) g.drawImage(body.mask.hands, 0, 0); if (L.arms) g.drawImage(body.mask.arms, 0, 0); g.globalCompositeOperation = "source-over"; }
  return { c: out, box, centre, unit };
}
function draw(g: CanvasRenderingContext2D, im: HTMLCanvasElement, a: P, b: P, c: P, A: P, B: P, C: P) {
  const det = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (!det) return;
  const area = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])); if (area < 0.05) return;
  const m = (i: 0 | 1) => { const p = B[i] - A[i], q = C[i] - A[i], x = (p * (c[1] - a[1]) - q * (b[1] - a[1])) / det, y = (q * (b[0] - a[0]) - p * (c[0] - a[0])) / det; return [x, y, A[i] - x * a[0] - y * a[1]]; }, X = m(0), Y = m(1);
  // Triangles are drawn slightly larger than they are, so no hairline shows between them.
  const cx = (A[0] + B[0] + C[0]) / 3, cy = (A[1] + B[1] + C[1]) / 3, grow = (p: P): P => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * 0.9, p[1] + (dy / l) * 0.9]; }, g1 = grow(A), g2 = grow(B), g3 = grow(C);
  g.save(); g.beginPath(); g.moveTo(...g1); g.lineTo(...g2); g.lineTo(...g3); g.closePath(); g.clip(); g.setTransform(X[0], Y[0], X[1], Y[1], X[2], Y[2]); g.drawImage(im, 0, 0); g.restore();
}
