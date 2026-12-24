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
