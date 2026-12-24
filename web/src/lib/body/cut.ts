"use client";
import { canvas, loadImage } from "../client";
import type { Pose } from "../fitting/warp";
import { splitMask } from "../fitting/render";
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
const known = new Map<string, Promise<Parts>>();
/** Reads a saved photo once: who is in it, which pixels are clothes, and where the top ends. Nothing leaves the browser. */
export function readPhoto(p: SavedPhoto): Promise<Parts> { const key = p.file_id + JSON.stringify(p.pose); let r = known.get(key); if (!r) { r = read(p); r.catch(() => known.delete(key)); known.set(key, r); } return r; }
async function read(p: SavedPhoto): Promise<Parts> {
  if (!p.pose) throw new Error("This photo has no body points yet. Open it in the photo fitting room and place them first.");
  const im = await loadImage(`/api/files/${p.file_id}`), k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)), c = canvas(im.naturalWidth * k, im.naturalHeight * k), g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0, c.width, c.height); const W = c.width, H = c.height;
  const j = Object.fromEntries(Object.entries(p.pose).map(([n, v]) => [n, [v[0] * W, v[1] * H, v[2]]])) as Pose, { partMaps } = await import("../vision/person"), { person, cloth } = await partMaps(c, j), d = g.getImageData(0, 0, W, H).data; alone(person, W, H, j);
  // The top ends where the colour of the clothes changes most, somewhere around the hips.
  const sh = (j.lShoulder[1] + j.rShoulder[1]) / 2, hip = (j.lHip[1] + j.rHip[1]) / 2, knee = (j.lKnee[1] + j.rKnee[1]) / 2, xl = Math.min(j.lHip[0], j.rHip[0]), xr = Math.max(j.lHip[0], j.rHip[0]), a = Math.max(0, Math.round(hip - (hip - sh) * 0.3)), b = Math.min(H, Math.round(hip + (knee - hip) * 0.55)), rows: [number, number, number][] = [];
  for (let y = a; y < b; y++) { const s = [0, 0, 0]; let n = 0; for (let x = Math.round(xl); x < xr; x += 2) { const i = y * W + x; if (cloth[i] > 0.5) { for (let q = 0; q < 3; q++) s[q] += d[i * 4 + q]; n++; } } rows.push(n > 3 ? [s[0] / n, s[1] / n, s[2] / n] : rows.at(-1) ?? [0, 0, 0]); }
  const span = Math.max(4, Math.round(H * 0.008)); let hem = Math.round(hip), best = 0; for (let y = span; y < rows.length - span; y++) { let e = 0; for (let q = 0; q < 3; q++) { let u = 0, v = 0; for (let o = 1; o <= span; o++) { u += rows[y - o][q]; v += rows[y + o - 1][q]; } e += Math.abs(u - v) / span; } if (e > best) { best = e; hem = a + y; } }
  const pick = (x: number, y: number, r: number) => { const q: number[][] = [[], [], []], D = g.getImageData(Math.max(0, x - r), Math.max(0, y - r), 2 * r, 2 * r).data; for (let i = 0; i < D.length; i += 4) for (let o = 0; o < 3; o++) q[o].push(D[i + o]); return q.map(middle) as [number, number, number]; };
  return { c, person, cloth, hem, joints: j, mask: p.mask_file ? splitMask(await loadImage(`/api/files/${p.mask_file}`), W, H) : null, tone: pick((j.lElbow[0] + j.lWrist[0]) / 2, (j.lElbow[1] + j.lWrist[1]) / 2, 6), own: pick((xl + xr) / 2, Math.min(H - 8, hem + H * 0.03), 8) };
}
/** Takes away only the clothes that are being replaced. Face, hair, hands and everything else stay exactly as photographed. */
export function layersFor(p: Parts, items: Item[]): Layers {
  const { c, person, cloth, hem, joints: j, tone } = p, W = c.width, H = c.height, src = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H), back = canvas(W, H), bare = canvas(W, H), front = canvas(W, H), bg = back.getContext("2d")!, B = bg.createImageData(W, H), N = bg.createImageData(W, H);
  const top = items.some(i => i.category === "tops"), low = items.some(i => slotOf(i) === "bottom"), shorts = items.some(i => i.subcategory === "Shorts"), shoes = items.some(i => slotOf(i) === "shoes"), feet = Math.min(j.lAnkle[1], j.rAnkle[1]) - H * 0.005, wrist = (x: number, y: number) => ["l", "r"].some(s => Math.hypot(x - j[s + "Wrist"][0], y - j[s + "Wrist"][1]) < H * 0.045);
  const toLine = (x: number, y: number, a: number[], b: number[]) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.min(1.25, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); }, kneeY = Math.min(j.lKnee[1], j.rKnee[1]);
  // Below the knee only what lies along a leg counts, so scraps of floor drop out.
  const leg = (x: number, y: number) => (y < kneeY ? 1 : 1 - clear(Math.min(toLine(x, y, j.lKnee, j.lAnkle), toLine(x, y, j.rKnee, j.rAnkle)) / H, 0.036, 0.047));
  // Trousers that stay on are continued upwards under a shorter top, in their own colour.
  const patch = canvas(W, H); if (top && !low) { const g = patch.getContext("2d")!, strip = Math.max(6, Math.round(H * 0.012)); for (let y = hem - Math.round(H * 0.09); y < hem + 3; y += strip) g.drawImage(c, 0, hem + 6, W, strip, 0, y, W, strip); } const P = top && !low ? patch.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data : null;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const o = i * 4, a = clear(person[i], 0.6, 0.88) * leg(x, y), cl = clear(cloth[i], 0.25, 0.55), above = y < hem, gone = (above ? top : low) ? cl : 0, foot = shoes && y > feet ? 1 : 0; let k = Math.max(gone, foot); if (wrist(x, y) && cloth[i] < 0.6) k = foot;
    B.data[o] = src.data[o]; B.data[o + 1] = src.data[o + 1]; B.data[o + 2] = src.data[o + 2]; B.data[o + 3] = 255 * a * (1 - k);
    if (k > 0 && a > 0 && !foot) { if (P && above && y > hem - H * 0.085 && P[o + 3]) { N.data[o] = P[o]; N.data[o + 1] = P[o + 1]; N.data[o + 2] = P[o + 2]; N.data[o + 3] = 255 * a; } else if (above ? !(y > (j.lShoulder[1] + j.rShoulder[1]) / 2 && x > Math.min(j.lShoulder[0], j.rShoulder[0]) && x < Math.max(j.lShoulder[0], j.rShoulder[0])) : shorts && y > (j.lKnee[1] + j.rKnee[1]) / 2 - H * 0.04) { const l = 0.92; N.data[o] = tone[0] * l; N.data[o + 1] = tone[1] * l; N.data[o + 2] = tone[2] * l; N.data[o + 3] = 255 * a; } }
  }
  bg.putImageData(B, 0, 0); bare.getContext("2d")!.putImageData(N, 0, 0);
  // Head and hands come back on top, so collars sit behind the chin and cuffs behind the hands.
  const f = front.getContext("2d")!; if (p.mask) { f.drawImage(p.mask.hair, 0, 0); f.drawImage(p.mask.hands, 0, 0); f.globalCompositeOperation = "source-in"; f.drawImage(back, 0, 0);
    // Sleeves end at the wrist, so the forearm stays behind them.
    if (top) { f.globalCompositeOperation = "destination-out"; f.lineCap = "butt"; f.lineWidth = H * 0.075; for (const s of ["l", "r"]) { const e = j[s + "Elbow"], w = j[s + "Wrist"], S = j[s + "Shoulder"]; f.beginPath(); f.moveTo(S[0], S[1] + H * 0.03); f.lineTo(e[0], e[1]); f.lineTo(e[0] + (w[0] - e[0]) * 1.02, e[1] + (w[1] - e[1]) * 1.02); f.stroke(); } } if (top && !low) { f.globalCompositeOperation = "source-over"; } if (low && !top) { f.globalCompositeOperation = "source-over"; f.save(); f.beginPath(); f.rect(0, 0, W, hem + 2); f.clip(); f.drawImage(back, 0, 0); f.restore(); } }
  return { back, front, bare, tone: `rgb(${tone.map(Math.round).join()})`, joints: j, w: W, h: H };
}
