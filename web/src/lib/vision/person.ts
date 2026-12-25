import { canvas } from "../client";
import type { Pose } from "../fitting/warp";
type V = typeof import("@mediapipe/tasks-vision");
// Names follow the picture: "l" is the side on the left of the photo.
const IDX: Record<string, [number, number]> = { Shoulder: [12, 11], Elbow: [14, 13], Wrist: [16, 15], Hip: [24, 23], Knee: [26, 25], Ankle: [28, 27], Foot: [32, 31], Index: [20, 19], Ear: [8, 7] };
let tools: Promise<{ pose: import("@mediapipe/tasks-vision").PoseLandmarker; seg: import("@mediapipe/tasks-vision").ImageSegmenter }> | null = null;
const load = () => (tools ??= (async () => { const v: V = await import("@mediapipe/tasks-vision"), f = await v.FilesetResolver.forVisionTasks("/mediapipe"); const [pose, seg] = await Promise.all([v.PoseLandmarker.createFromOptions(f, { baseOptions: { modelAssetPath: "/models/pose_landmarker_lite.task" }, runningMode: "IMAGE", numPoses: 4 }), v.ImageSegmenter.createFromOptions(f, { baseOptions: { modelAssetPath: "/models/selfie_multiclass.tflite" }, runningMode: "IMAGE", outputConfidenceMasks: true, outputCategoryMask: false })]); return { pose, seg }; })().catch(e => { tools = null; throw e; }));
/** Every person found, with joints in pixels of the picture and a confidence from 0 to 1. */
export async function findPeople(c: HTMLCanvasElement): Promise<Pose[]> {
  const { pose } = await load();
  const scan = (X: number, Y: number, W: number, H: number): Pose[] => {
    let src = c; if (X || Y || W !== c.width || H !== c.height) { src = canvas(W, H); src.getContext("2d")!.drawImage(c, -X, -Y); }
    return pose.detect(src).landmarks.map(m => {
      const at = (i: number): [number, number, number] => [X + m[i].x * W, Y + m[i].y * H, m[i].visibility ?? 1], flip = m[12].x > m[11].x, out: Pose = { nose: at(0) };
      for (const [k, [a, b]] of Object.entries(IDX)) { out["l" + k] = at(flip ? b : a); out["r" + k] = at(flip ? a : b); }
      return out;
    });
  };
  const W = c.width, H = c.height; let found = scan(0, 0, W, H);
  // A person who is small in the frame is often found after cutting away the edges.
  for (const cut of [0.14, 0.24]) if (!found.length) found = scan(W * cut, H * cut * 0.8, W * (1 - 2 * cut), H * (1 - 1.6 * cut));
  // Wide photos often hold several people and the first look can miss some, so each side is searched as well.
  if (W > H * 0.95) for (const x of [0, 0.25, 0.5]) for (const p of scan(W * x, 0, W * 0.5, H)) {
    const sure = ["lShoulder", "rShoulder", "lHip", "rHip"].every(k => p[k][2] > 0.6), centre = (q: Pose) => (q.lShoulder[0] + q.rShoulder[0] + q.lHip[0] + q.rHip[0]) / 4, inside = centre(p) > W * x + W * 0.06 && centre(p) < W * (x + 0.5) - W * 0.06;
    if (sure && inside && found.length < 6 && !found.some(q => Math.abs(centre(q) - centre(p)) < Math.max(size(q), size(p)) * 0.22)) found.push(p);
  }
  return found.sort((a, b) => size(b) - size(a));
}
/** How sure the model is, per pixel, that a pixel is the person, and that it is clothing. Read in overlapping squares, so edges stay sharp on tall photos. */
export async function partMaps(c: HTMLCanvasElement, pose: Pose) {
  const { seg } = await load(), W = c.width, H = c.height, xs = Object.values(pose).map(p => p[0]), ys = Object.values(pose).map(p => p[1]), tall = Math.max(...ys) - Math.min(...ys), x0 = Math.max(0, Math.min(...xs) - tall * 0.16), x1 = Math.min(W, Math.max(...xs) + tall * 0.16), y0 = Math.max(0, Math.min(...ys) - tall * 0.2), y1 = Math.min(H, Math.max(...ys) + tall * 0.12), side = Math.max(x1 - x0, (y1 - y0) * 0.44), n = Math.max(1, Math.ceil((y1 - y0 - side) / (side * 0.62)) + 1);
  const person = new Float32Array(W * H), cloth = new Float32Array(W * H), sum = new Float32Array(W * H), cx = (x0 + x1) / 2;
  for (let k = 0; k < n; k++) {
    const top = n === 1 ? y0 : y0 + ((y1 - y0 - side) * k) / (n - 1), left = cx - side / 2, t = canvas(512, 512), g = t.getContext("2d")!; g.fillStyle = "#888"; g.fillRect(0, 0, 512, 512); g.drawImage(c, left, top, side, side, 0, 0, 512, 512);
    const r = seg.segment(t), M = r.confidenceMasks!, w = M[0].width, h = M[0].height, bg = M[0].getAsFloat32Array(), cl = M[4].getAsFloat32Array();
    for (let y = Math.max(0, Math.ceil(top)); y < Math.min(H, top + side); y++) for (let x = Math.max(0, Math.ceil(left)); x < Math.min(W, left + side); x++) {
      const u = ((x - left) / side) * (w - 1), v = ((y - top) / side) * (h - 1), a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b, A = b * w + a, R = a < w - 1 ? 1 : 0, D = b < h - 1 ? w : 0, mix = (q: Float32Array) => (q[A] * (1 - fu) + q[A + R] * fu) * (1 - fv) + (q[A + D] * (1 - fu) + q[A + D + R] * fu) * fv, o = Math.min(1, 0.03 + Math.min(v, h - 1 - v) / (h * 0.18)), i = y * W + x;
      person[i] += (1 - mix(bg)) * o; cloth[i] += mix(cl) * o; sum[i] += o;
    }
    M.forEach(m => m.close());
  }
  for (let i = 0; i < sum.length; i++) if (sum[i]) { person[i] /= sum[i]; cloth[i] /= sum[i]; } return { person, cloth };
}
/** The height at which the top ends: where the colour of the clothes changes most, somewhere around the hips. */
export function hemOf(d: Uint8ClampedArray, cloth: Float32Array, j: Pose, W: number, H: number) {
  const sh = (j.lShoulder[1] + j.rShoulder[1]) / 2, hip = (j.lHip[1] + j.rHip[1]) / 2, knee = (j.lKnee[1] + j.rKnee[1]) / 2, xl = Math.min(j.lHip[0], j.rHip[0]), xr = Math.max(j.lHip[0], j.rHip[0]), a = Math.max(0, Math.round(hip - (hip - sh) * 0.3)), b = Math.min(H, Math.round(hip + (knee - hip) * 0.55)), rows: [number, number, number][] = [];
  for (let y = a; y < b; y++) { const s = [0, 0, 0]; let n = 0; for (let x = Math.max(0, Math.round(xl)); x < Math.min(W, xr); x += 2) { const i = y * W + x; if (cloth[i] > 0.5) { for (let q = 0; q < 3; q++) s[q] += d[i * 4 + q]; n++; } } rows.push(n > 3 ? [s[0] / n, s[1] / n, s[2] / n] : rows.at(-1) ?? [0, 0, 0]); }
  const span = Math.max(4, Math.round(H * 0.008)); let hem = Math.round(hip), best = 0; for (let y = span; y < rows.length - span; y++) { let e = 0; for (let q = 0; q < 3; q++) { let u = 0, v = 0; for (let o = 1; o <= span; o++) { u += rows[y - o][q]; v += rows[y + o - 1][q]; } e += Math.abs(u - v) / span; } if (e > best) { best = e; hem = a + y; } } return hem;
}
export type WornPart = "Top" | "Bottom";
/** The hem as a line that may curve: for every column the height where the colour above differs most from the colour below, close to the first guess and without jumps. */
export function hemLine(d: Uint8ClampedArray, on: (i: number) => boolean, guess: number, x0: number, x1: number, W: number, H: number): Float32Array {
  const reach = Math.round(H * 0.07), a = Math.max(2, guess - reach), b = Math.min(H - 3, guess + reach), n = b - a + 1, w = x1 - x0 + 1, span = Math.max(3, Math.round(H * 0.008)), cost = new Float32Array(w * n), from = new Int8Array(w * n), line = new Float32Array(W).fill(guess);
  for (let c = 0; c < w; c++) for (let r = 0; r < n; r++) {
    let e = 0, k = 0; for (let o = 1; o <= span; o++) { const u = (Math.max(0, a + r - o) * W + x0 + c), v = Math.min(H - 1, a + r + o - 1) * W + x0 + c; if (!on(u) || !on(v)) continue; k++; for (let q = 0; q < 3; q++) e += Math.abs(d[u * 4 + q] - d[v * 4 + q]); }
    let best = 0, step = 0; if (c) { best = Infinity; for (let s = -2; s <= 2; s++) { const p = r + s; if (p < 0 || p >= n) continue; const z = cost[(c - 1) * n + p] + Math.abs(s) * 14; if (z < best) { best = z; step = s; } } } from[c * n + r] = step; cost[c * n + r] = best - (k ? e / k : 0) + Math.abs(a + r - guess) * 0.12;
  }
  let r = 0; for (let k = 1; k < n; k++) if (cost[(w - 1) * n + k] < cost[(w - 1) * n + r]) r = k; const raw = new Float32Array(w); for (let c = w - 1; c >= 0; c--) { raw[c] = a + r; r += from[c * n + r]; } const soft = Math.max(2, Math.round(w * 0.018)); for (let c = 0; c < w; c++) { let s = 0, k = 0; for (let q = Math.max(0, c - soft); q <= Math.min(w - 1, c + soft); q++) { s += raw[q]; k++; } line[x0 + c] = s / k; } for (let x = 0; x < x0; x++) line[x] = line[x0]; for (let x = x1 + 1; x < W; x++) line[x] = line[x1]; return line;
}
/** Takes out what shows inside the collar, such as a T-shirt under a sweater: colours near the neck that the rest of the garment does not have. */
export function clearCollar(d: Uint8ClampedArray, m: Uint8ClampedArray, j: Pose, W: number, H: number, hem?: Float32Array) {
  const sy = (j.lShoulder[1] + j.rShoulder[1]) / 2, hy = (j.lHip[1] + j.rHip[1]) / 2, cx = (j.lShoulder[0] + j.rShoulder[0]) / 2, sw = Math.abs(j.rShoulder[0] - j.lShoulder[0]), L = hy - sy, key = (i: number) => ((d[i * 4] >> 5) << 6) | ((d[i * 4 + 1] >> 5) << 3) | (d[i * 4 + 2] >> 5), seen = new Float32Array(512); let n = 0;
  for (let y = Math.round(sy + L * 0.35); y < Math.min(H, hy - L * 0.05); y++) for (let x = Math.max(0, Math.round(cx - sw * 0.45)); x < Math.min(W, cx + sw * 0.45); x++) { const i = y * W + x; if (m[i] > 128) { seen[key(i)]++; n++; } } if (n < 200) return 0;
  // Neighbouring shades count too, so folds and light do not look like another garment.
  const known = (k: number) => { let s = 0; const r = k >> 6, g = (k >> 3) & 7, b = k & 7; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) { const R = r + u, G = g + v, B = b + w; if (R >= 0 && G >= 0 && B >= 0 && R < 8 && G < 8 && B < 8) s += seen[(R << 6) | (G << 3) | B]; } return s / n > 0.02; }, ok = Array.from({ length: 512 }, (_, k) => known(k));
  // Whatever hangs under the hem and has colours the garment does not have, such as the edge of the trousers, goes too.
  if (hem) { const deep = Math.round(L * 0.16), up: number[] = []; for (let x = 0; x < W; x++) { let y = Math.min(H - 1, Math.ceil(hem[x])); while (y > hem[x] - 6 && y > 0 && !m[y * W + x]) y--; if (m[y * W + x] && !ok[key(y * W + x)]) up.push(y * W + x); } while (up.length) { const i = up.pop()!; if (!m[i] || ok[key(i)] || Math.floor(i / W) < hem[i % W] - deep) continue; m[i] = 0; up.push(i - 1, i + 1, i - W); if (i + W < m.length) up.push(i + W); } }
  // The open neck is followed downwards row by row: a stretch that is empty or has foreign colours, with garment on both sides. Narrow stretches are a zip or a seam and stay.
  const x0 = Math.max(0, Math.round(cx - sw * 0.42)), x1 = Math.min(W - 1, Math.round(cx + sw * 0.42)), y1 = Math.min(H - 1, Math.round(sy + L * 0.5)), wide = sw * 0.05, rim = Math.max(1, Math.round(sw * 0.008)), open = (i: number) => m[i] <= 60 || !ok[key(i)]; let was: [number, number] | null = null, gone = 0;
  for (let y = 0; y <= y1; y++) {
    let best: [number, number] | null = null; for (let x = x0, from = -1; x <= x1 + 1; x++) { const o = x <= x1 && (open(y * W + x) || (from >= 0 && x + 2 <= x1 && (open(y * W + x + 1) || open(y * W + x + 2)))); if (o) { if (from < 0) from = x; continue; } if (from >= 0) { const r: [number, number] = [from, x - 1]; from = -1; if (r[0] <= x0 || r[1] >= x1 || r[1] - r[0] < wide) continue; const near = was ? Math.min(r[1], was[1]) - Math.max(r[0], was[0]) > 0 : r[0] < cx + sw * 0.15 && r[1] > cx - sw * 0.15; if (near && (!best || r[1] - r[0] > best[1] - best[0])) best = r; } }
    if (!best) { if (was) break; for (let x = Math.round(cx - sw * 0.2); x < cx + sw * 0.2; x++) if (m[y * W + x] && !ok[key(y * W + x)]) { m[y * W + x] = 0; gone++; } continue; }
    for (let x = best[0] - rim; x <= best[1] + rim; x++) if (m[y * W + x]) { m[y * W + x] = 0; gone++; } was = best;
  }
  return gone;
}
/** When the clothes in a picture are on a person, gives the top and the bottom without the person. Null when nobody is wearing them. `sure` is false when neither a face nor bare hands or neck show, because tan cloth can look like skin. */
export async function wornParts(c: HTMLCanvasElement, subject: HTMLCanvasElement): Promise<{ parts: Partial<Record<WornPart, HTMLCanvasElement>>; sure: boolean; pose: Pose } | null> {
  const { seg } = await load(), r = seg.segment(c), M = r.confidenceMasks!, mw = M[2].width, mh = M[2].height, skin = M[2].getAsFloat32Array().slice(), face = M[3].getAsFloat32Array(), hair = M[1].getAsFloat32Array(), wear = M[4].getAsFloat32Array().slice(); let f = 0, s = 0, h = 0; for (let i = 0; i < face.length; i++) { if (face[i] > 0.6) f++; if (hair[i] > 0.7) h++; if (skin[i] > 0.6) s++; } const all = face.length, seen = f / all > 0.0015 && h / all > 0.0008; M.forEach(m => m.close()); if (!seen && s / all < 0.02) return null;
  const j = (await findPeople(c))[0]; if (!j || Math.min(j.lShoulder[2], j.rShoulder[2]) < (seen ? 0.6 : 0.9)) return null;
  const W = c.width, H = c.height, near = (q: Float32Array, p: [number, number, number], k: number) => { const X = Math.round((p[0] / W) * (mw - 1)), Y = Math.round((p[1] / H) * (mh - 1)), z = Math.round(mw * k); let n = 0, t = 0; for (let y = Math.max(0, Y - z); y <= Math.min(mh - 1, Y + z); y++) for (let x = Math.max(0, X - z); x <= Math.min(mw - 1, X + z); x++) { t++; if (q[y * mw + x] > 0.6) n++; } return t ? n / t : 0; };
  const chest: [number, number, number] = [(j.lShoulder[0] + j.rShoulder[0] + j.lHip[0] + j.rHip[0]) / 4, (j.lShoulder[1] + j.rShoulder[1] + j.lHip[1] + j.rHip[1]) / 4, 1], sure = seen || (near(wear, chest, 0.08) > 0.8 && near(skin, j.lWrist, 0.05) > 0.15 && near(skin, j.rWrist, 0.05) > 0.15);
  const { cloth } = await partMaps(c, j), d = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data, a = subject.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data, seesHips = Math.min(j.lHip[2], j.rHip[2]) > 0.5 && (j.lHip[1] + j.rHip[1]) / 2 < H * 0.97, hem = seesHips ? hemOf(d, cloth, j, W, H) : H, ankle = (j.lAnkle[1] + j.rAnkle[1]) / 2, out: Partial<Record<WornPart, HTMLCanvasElement>> = {};
  const sw = Math.abs(j.rShoulder[0] - j.lShoulder[0]), mid = (j.lHip[0] + j.rHip[0]) / 2, line = seesHips ? hemLine(d, i => a[i * 4 + 3] > 128 && cloth[i] > 0.4, hem, Math.max(0, Math.round(mid - sw * 0.75)), Math.min(W - 1, Math.round(mid + sw * 0.75)), W, H) : new Float32Array(W).fill(H);
  for (const k of ["Top", "Bottom"] as const) { const o = canvas(W, H), g = o.getContext("2d", { willReadFrequently: true })!, q = g.createImageData(W, H), m = new Uint8ClampedArray(W * H), low = Math.min(H, ankle + H * 0.012); let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (k === "Top" ? y >= line[x] - 1 : y < line[x] + 2 || y >= low) continue; const i = y * W + x, t = Math.min(1, Math.max(0, (cloth[i] - 0.35) / 0.3)); m[i] = Math.min(a[i * 4 + 3], 255 * t); if (m[i] > 128) n++; } if (k === "Bottom" && !seesHips) continue; if (n > W * H * 0.015) { if (k === "Top") clearCollar(d, m, j, W, H, seesHips ? line : undefined); for (let i = 0; i < m.length; i++) q.data[i * 4 + 3] = m[i]; g.putImageData(q, 0, 0); out[k] = o; } }
  return out.Top || out.Bottom ? { parts: out, sure, pose: j } : null;
}
export const size = (p: Pose) => Math.abs((p.lAnkle[1] + p.rAnkle[1]) / 2 - p.nose[1]);
/** Red holds hair and face, green the hands, blue the forearms. These parts can stay in front of clothes. */
export async function bodyMask(c: HTMLCanvasElement, pose: Pose): Promise<HTMLCanvasElement> {
  const { seg } = await load(), r = seg.segment(c), M = r.confidenceMasks!, w = M[0].width, h = M[0].height, hair = M[1].getAsFloat32Array(), skin = M[2].getAsFloat32Array(), face = M[3].getAsFloat32Array();
  const o = canvas(w, h), g = o.getContext("2d")!, d = g.createImageData(w, h), kx = c.width / w, ky = c.height / h;
  const arms = (["l", "r"] as const).map(s => { const e = pose[s + "Elbow"], a = pose[s + "Wrist"], i = pose[s + "Index"] ?? a, fl = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, hx = a[0] + (i[0] - a[0]) * 1.5, hy = a[1] + (i[1] - a[1]) * 1.5; return { e, a, hx, hy, fl }; });
  const near = (x: number, y: number, a: number[], bx: number, by: number, rad: number) => { const dx = bx - a[0], dy = by - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))), q = Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t) / rad; return Math.min(1, Math.max(0, (1.15 - q) / 0.15)); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = y * w + x, X = x * kx, Y = y * ky, s = skin[n]; let hand = 0, fore = 0; if (s > 0.05) for (const a of arms) { hand = Math.max(hand, near(X, Y, a.a, a.hx, a.hy, a.fl * 0.36)); fore = Math.max(fore, near(X, Y, a.e, a.a[0], a.a[1], a.fl * 0.3)); } d.data.set([Math.max(hair[n], face[n]) * 255, s * hand * 255, s * fore * 255, 255], n * 4); }
  g.putImageData(d, 0, 0); M.forEach(m => m.close()); return o;
}
export function checkPhoto(c: HTMLCanvasElement, pose: Pose | null, people: number): string[] {
  const out: string[] = [], W = c.width, H = c.height, s = canvas(48, 48), g = s.getContext("2d")!; g.drawImage(c, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 2304;
  if (Math.min(W, H) < 480) out.push("The photo is small, so the result will look soft."); if (l < 62) out.push("The photo is dark. Daylight gives a cleaner result."); if (l > 232) out.push("The photo is very bright, so edges may be missed.");
  if (!pose) return ["No person was found. Use a photo with one person, or place the points by hand.", ...out];
  const see = (k: string) => pose[k][2] > 0.5 && pose[k][0] > 0 && pose[k][0] < W && pose[k][1] > 0 && pose[k][1] < H, sw = Math.abs(pose.rShoulder[0] - pose.lShoulder[0]), tl = Math.abs((pose.lHip[1] + pose.rHip[1] - pose.lShoulder[1] - pose.rShoulder[1]) / 2);
  if (!see("lAnkle") || !see("rAnkle")) out.push("The feet are not clearly visible, so trousers and shoes may sit wrong."); if (!see("lShoulder") || !see("rShoulder")) out.push("Both shoulders should be visible."); if (!see("lWrist") || !see("rWrist")) out.push("A hand is hidden or in a pocket. Check that sleeve after placing a top.");
  if (size(pose) < H * 0.45) out.push("You are small in the picture. Stand closer or crop it."); if (sw < tl * 0.42) out.push("You seem to be turned sideways. A photo from the front works best.");
  const m = (pose.lShoulder[0] + pose.rShoulder[0]) / 2; if ([pose.lWrist, pose.rWrist].some(p => Math.abs(p[0] - m) < sw * 0.3 && p[1] < pose.lHip[1])) out.push("An arm crosses the body. Check the edges around that hand."); if (people > 1) out.push(`${people} people were found. Check that the right one is chosen.`);
  return out;
}
