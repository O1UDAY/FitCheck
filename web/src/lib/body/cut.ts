"use client";
import { canvas, loadImage } from "../client";
import type { Pose } from "../fitting/warp";
import { splitMask } from "../fitting/render";
import { bleed } from "./drape";
import { slotOf, type Item } from "../items";
import type { Layers } from "@/components/three/person";
type Parts = { c: HTMLCanvasElement; person: Float32Array; cloth: Float32Array; hem: number; joints: Pose; mask: ReturnType<typeof splitMask> | null; tone: [number, number, number]; own: [number, number, number] };
export type SavedPhoto = { id: string; file_id: string; mask_file: string | null; view: string; pose: Pose | null };
const clear = (a: number, lo: number, hi: number) => { const t = Math.min(1, Math.max(0, (a - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
const middle = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1] ?? 128;
/** Keeps the one connected shape that holds the body, so furniture and other people drop out. */
function alone(m: Float32Array, W: number, H: number, j: Pose) {
  const seen = new Uint8Array(W * H), stack: number[] = []; for (const k of ["lShoulder", "rShoulder", "lHip", "rHip", "lKnee", "rKnee", "lAnkle", "rAnkle", "nose"]) stack.push(Math.min(H - 1, Math.max(0, Math.round(j[k][1]))) * W + Math.min(W - 1, Math.max(0, Math.round(j[k][0]))));
  while (stack.length) { const i = stack.pop()!; if (seen[i] || m[i] < 0.42) continue; seen[i] = 1; const x = i % W; if (x) stack.push(i - 1); if (x < W - 1) stack.push(i + 1); if (i >= W) stack.push(i - W); if (i < W * (H - 1)) stack.push(i + W); }
  for (let i = 0; i < m.length; i++) if (!seen[i]) m[i] = 0;
}
/** Clothes with a thin border added, because the edge of an old garment is otherwise left behind as a pale line. */
function widen(m: Float32Array, W: number, H: number, r: number) { let a = m; for (const s of [1, W]) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { let v = 0; for (let k = -r; k <= r; k++) { const p = a[i + k * s]; if (p > v) v = p; } o[i] = v; } a = o; } void H; return a; }
const known = new Map<string, Promise<Parts>>();
/** Reads a saved photo once: who is in it, which pixels are clothes, and where the top ends. Nothing leaves the browser. */
export function readPhoto(p: SavedPhoto): Promise<Parts> { const key = p.file_id + JSON.stringify(p.pose); let r = known.get(key); if (!r) { r = read(p); r.catch(() => known.delete(key)); known.set(key, r); } return r; }
async function read(p: SavedPhoto): Promise<Parts> {
  if (!p.pose) throw new Error("This photo has no body points yet. Open it in the photo fitting room and place them first.");
  const im = await loadImage(`/api/files/${p.file_id}`), k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0, c.width, c.height); const W = c.width, H = c.height;
  const j = Object.fromEntries(Object.entries(p.pose).map(([n, v]) => [n, [v[0] * W, v[1] * H, v[2]]])) as Pose, { partMaps, hemOf } = await import("../vision/person"), { findSubject } = await import("../vision/cutout"), { person, cloth } = await partMaps(c, j), d = g.getImageData(0, 0, W, H).data; alone(person, W, H, j);
  // The careful cutout gives the outline. The body map only decides which of the things it found are the person.
  try { const m = (await findSubject(c, { quick: true })).getContext("2d")!.getImageData(0, 0, W, H).data, same = [0, 0]; for (let i = 0; i < person.length; i++) { const p = person[i] > 0.5, q = m[i * 4 + 3] > 127; if (p && q) same[0]++; if (p || q) same[1]++; } if (same[0] / same[1] > 0.72) for (let i = 0; i < person.length; i++) person[i] = person[i] < 0.08 ? 0 : 0.6 + 0.28 * (m[i * 4 + 3] / 255); } catch { /* the body map is used alone */ }
  const xl = Math.min(j.lHip[0], j.rHip[0]), xr = Math.max(j.lHip[0], j.rHip[0]), hem = hemOf(d, cloth, j, W, H);
  const pick = (x: number, y: number, r: number) => { const q: number[][] = [[], [], []], D = g.getImageData(Math.max(0, x - r), Math.max(0, y - r), 2 * r, 2 * r).data; for (let i = 0; i < D.length; i += 4) for (let o = 0; o < 3; o++) q[o].push(D[i + o]); return q.map(middle) as [number, number, number]; };
  return { c, person, cloth, hem, joints: j, mask: p.mask_file ? splitMask(await loadImage(`/api/files/${p.mask_file}`), W, H) : null, tone: pick((j.lElbow[0] + j.lWrist[0]) / 2, (j.lElbow[1] + j.lWrist[1]) / 2, 6), own: pick((xl + xr) / 2, Math.min(H - 8, hem + H * 0.03), 8) };
}
/** What decides which parts of a photo are taken away. Swapping one top for another changes none of it. */
const SHORT = ["T-shirt", "Polo shirt"], longSleeves = (items: Item[]) => items.some(i => i.category === "tops" && !SHORT.includes(i.subcategory));
export const partsTaken = (items: Item[]) => [items.some(i => i.category === "tops"), longSleeves(items), ...["bottom", "shoes"].map(s => items.some(i => slotOf(i) === s)), items.some(i => i.subcategory === "Shorts")].join();
/** Takes away only the clothes that are being replaced. Face, hair, hands and everything else stay exactly as photographed. */
export function layersFor(p: Parts, items: Item[]): Layers {
  const { c, person, cloth, hem, joints: j, tone } = p, W = c.width, H = c.height, src = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H), back = canvas(W, H), bare = canvas(W, H), front = canvas(W, H), bg = back.getContext("2d")!, B = bg.createImageData(W, H), N = bg.createImageData(W, H);
  const top = items.some(i => i.category === "tops"), low = items.some(i => slotOf(i) === "bottom"), shorts = items.some(i => i.subcategory === "Shorts"), shoes = items.some(i => slotOf(i) === "shoes"), feet = Math.min(j.lAnkle[1], j.rAnkle[1]) - H * 0.005, wrist = (x: number, y: number) => ["l", "r"].some(s => Math.hypot(x - j[s + "Wrist"][0], y - j[s + "Wrist"][1]) < H * 0.045);
  const toLine = (x: number, y: number, a: number[], b: number[]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1.25, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }, kneeY = Math.min(j.lKnee[1], j.rKnee[1]);
  // Below the knee only what lies along a leg counts, so scraps of floor drop out.
  const leg = (x: number, y: number) => (y < kneeY ? 1 : 1 - clear(Math.min(toLine(x, y, j.lKnee, j.lAnkle), toLine(x, y, j.rKnee, j.rAnkle)) / H, 0.036, 0.047));
  // Trousers that stay on are continued upwards under a shorter top, in their own colour.
  const patch = canvas(W, H); if (top && !low) { const g = patch.getContext("2d")!, strip = Math.max(6, Math.round(H * 0.012)); for (let y = hem - Math.round(H * 0.09); y < hem + 3; y += strip) g.drawImage(c, 0, hem + 6, W, strip, 0, y, W, strip); } const P = top && !low ? patch.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data : null;
  // Under a sleeve that is taken away there is an arm, and an arm is narrower than a sleeve.
  const covered = (s: string) => { let n = 0; for (const t of [0.25, 0.4, 0.55]) { const x = Math.round(j[s + "Elbow"][0] + (j[s + "Wrist"][0] - j[s + "Elbow"][0]) * t), y = Math.round(j[s + "Elbow"][1] + (j[s + "Wrist"][1] - j[s + "Elbow"][1]) * t); if (cloth[y * W + x] > 0.5) n++; } return n > 1; }, fore = { l: covered("l"), r: covered("r") };
  const arm = (x: number, y: number) => { let v = 0; for (const s of ["l", "r"] as const) { const S = j[s + "Shoulder"], E = j[s + "Elbow"], Q = j[s + "Wrist"], u = toLine(x, y, S, E) / H, l = toLine(x, y, E, Q) / H; v = Math.max(v, 1 - clear(u, 0.027, 0.0295), fore[s] ? 1 - clear(l, 0.0215, 0.024) : 0); } return v; };
  // Where a new sleeve goes, the old shoulder and arm are not drawn at all, so nothing can stick out beside it.
  const long = longSleeves(items), under = (x: number, y: number) => { let v = 0; for (const s of ["l", "r"]) { const S = j[s + "Shoulder"], E = j[s + "Elbow"], Q = j[s + "Wrist"], out = s === "l" ? S[0] < j.rShoulder[0] ? -1 : 1 : S[0] < j.lShoulder[0] ? -1 : 1, dx = E[0] - S[0], dy = E[1] - S[1], t = ((x - S[0]) * dx + (y - S[1]) * dy) / (dx * dx + dy * dy || 1), n = Math.hypot(x - S[0] - dx * t, y - S[1] - dy * t) / H; if ((x - S[0]) * out > -H * 0.012 || t > 0.12) { if (n < 0.06 && t > -0.45) v = Math.max(v, 1 - clear(t, long ? 0.98 : 0.24, long ? 1.02 : 0.28)); if (long) { const fx = Q[0] - E[0], fy = Q[1] - E[1], f = ((x - E[0]) * fx + (y - E[1]) * fy) / (fx * fx + fy * fy || 1), m = Math.hypot(x - E[0] - fx * f, y - E[1] - fy * f) / H; if (m < 0.045 && f > -0.1) v = Math.max(v, 1 - clear(f, 0.7, 0.74)); } } } return v; };
  const wide = widen(cloth, W, H, Math.max(2, Math.round(H / 350)));
  // The outermost pixels of a cutout hold some of the old background. They take the colour of the person next to them.
  const solid = canvas(W, H), sg = solid.getContext("2d", { willReadFrequently: true })!, SD = sg.createImageData(W, H); for (let i = 0; i < person.length; i++) { const o = i * 4; SD.data[o] = src.data[o]; SD.data[o + 1] = src.data[o + 1]; SD.data[o + 2] = src.data[o + 2]; SD.data[o + 3] = 255 * clear(person[i], 0.84, 0.88); } sg.putImageData(SD, 0, 0); const near = bleed(solid, 3).getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const o = i * 4, a = clear(person[i], 0.6, 0.88) * leg(x, y), above = y < hem, hide = top && above ? under(x, y) : 0, cl = Math.max(clear(wide[i], 0.25, 0.55), hide), gone = (above ? top : low) ? cl : 0, foot = shoes && y > feet ? 1 : 0; let k = Math.max(gone, foot); if (wrist(x, y) && cloth[i] < 0.6) k = foot;
    const c = near; B.data[o] = c[o]; B.data[o + 1] = c[o + 1]; B.data[o + 2] = c[o + 2]; B.data[o + 3] = 255 * a * (1 - k);
    if (k > 0 && a > 0 && !foot) { if (P && above && y > hem - H * 0.085 && P[o + 3]) { N.data[o] = P[o]; N.data[o + 1] = P[o + 1]; N.data[o + 2] = P[o + 2]; N.data[o + 3] = 255 * a; } else if (above ? !(y > (j.lShoulder[1] + j.rShoulder[1]) / 2 && x > Math.min(j.lShoulder[0], j.rShoulder[0]) && x < Math.max(j.lShoulder[0], j.rShoulder[0])) : y > feet - H * 0.04 || shorts && y > (j.lKnee[1] + j.rKnee[1]) / 2 - H * 0.04) { const l = 0.92, A = above ? arm(x, y) * (1 - hide) : 1; N.data[o] = tone[0] * l; N.data[o + 1] = tone[1] * l; N.data[o + 2] = tone[2] * l; N.data[o + 3] = 255 * a * A; } }
  }
  bg.putImageData(B, 0, 0); bare.getContext("2d")!.putImageData(N, 0, 0);
  // Head and hands come back on top, so collars sit behind the chin and cuffs behind the hands.
  const f = front.getContext("2d")!; if (p.mask) { f.drawImage(p.mask.hair, 0, 0); f.drawImage(p.mask.hands, 0, 0); f.globalCompositeOperation = "source-in"; f.drawImage(back, 0, 0);
    // Sleeves end at the wrist, so the forearm stays behind them.
    if (top) { f.globalCompositeOperation = "destination-out"; f.lineCap = "butt"; f.lineWidth = H * 0.075; for (const s of ["l", "r"]) { const e = j[s + "Elbow"], w = j[s + "Wrist"], S = j[s + "Shoulder"]; f.beginPath(); f.moveTo(S[0], S[1] + H * 0.03); f.lineTo(e[0], e[1]); f.lineTo(e[0] + (w[0] - e[0]) * 1.02, e[1] + (w[1] - e[1]) * 1.02); f.stroke(); } } if (top && !low) { f.globalCompositeOperation = "source-over"; } if (low && !top) { f.globalCompositeOperation = "source-over"; f.save(); f.beginPath(); f.rect(0, 0, W, hem + 2); f.clip(); f.drawImage(back, 0, 0); f.restore(); } }
  return { back, front, bare, tone: `rgb(${tone.map(Math.round).join()})`, joints: j, w: W, h: H };
}
