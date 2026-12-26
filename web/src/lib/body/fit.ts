import * as THREE from "three";
import { fromOutline, type Shape } from "../studio/outline";
import type { P, Points } from "../studio/points";
import type { Manifest, Who } from "./load";
/**
 * Fits a 3D top to the real garment. The points set on the photo say how long the body and sleeves are, and which part of the photo belongs where:
 * hem on hem, cuff on cuff, seam on seam. It is plain geometry; nothing is recognised.
 */
export type Fitted = { shape: THREE.BufferGeometry; /** Height of the new hem. */ hem: number; /** Distance down the arm, in metres, where the sleeve ends. */ sleeve: number };
const V = (a: number[]) => new THREE.Vector3(...(a as [number, number, number])), lerp = (a: number, b: number, t: number) => a + (b - a) * t, mix = (a: P, b: P, t: number): P => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)], clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const far = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** The place at a share of the length of a bent line. */
const along = (l: P[], t: number): P => { const d = l.slice(1).map((p, i) => far(p, l[i])), all = d.reduce((a, b) => a + b, 0); let left = clamp(t) * all; for (let i = 0; i < d.length; i++) { if (left <= d[i] || i === d.length - 1) return mix(l[i], l[i + 1], left / (d[i] || 1)); left -= d[i]; } return l[0]; };
/** How far a point lies down the arm, and on which side of it. Side 0 faces forward, 1 the body, -1 away from it, 2 and -2 backwards. */
export function armOf(m: Manifest, who: Who) {
  const at = (n: string) => V(m.people[who].bones.find(b => b.name === n)!.at), joints = [at("upperarm01.L"), at("lowerarm01.L"), at("wrist.L")], first = joints[0].distanceTo(joints[1]), whole = first + joints[1].distanceTo(joints[2]);
  const bones = [0, 1].map(i => { const a = joints[i], d = joints[i + 1].clone().sub(a), l = d.length(); d.normalize(); const out = new THREE.Vector3(-d.y, d.x, 0).normalize(), fwd = new THREE.Vector3().crossVectors(d, out); if (fwd.z < 0) fwd.negate(); return { a, d, l, out, fwd }; }), q = new THREE.Vector3();
  return { whole, place(x: number, y: number, z: number) { q.set(Math.abs(x), y, z); const [u, v] = bones.map(b => { const r = q.clone().sub(b.a); return { t: r.dot(b.d), side: Math.atan2(-r.dot(b.out), r.dot(b.fwd)) / (Math.PI / 2) }; }), near = u.side - v.side > 2 ? v.side + 4 : v.side - u.side > 2 ? v.side - 4 : v.side, side = lerp(u.side, near, ease(-0.05, 0.05, v.t)); return { t: Math.min(u.t, first) + Math.max(0, v.t), side: side > 2 ? side - 4 : side < -2 ? side + 4 : side }; } };
}
/** Share of the way from the front middle to the side seam, measured over the curve of the body, because that is how cloth lies. */
function curve(a: number, b: number) { const N = 24, s = [0]; for (let i = 1; i <= N; i++) { const p = ((i - 1) / N) * (Math.PI / 2), q = (i / N) * (Math.PI / 2); s.push(s[i - 1] + Math.hypot(a * (Math.sin(q) - Math.sin(p)), b * (Math.cos(q) - Math.cos(p)))); } return (x: number, z: number) => { const w = Math.atan2(Math.abs(x) / a, z / b), back = w > Math.PI / 2, k = ((back ? Math.PI - w : w) / (Math.PI / 2)) * N, i = Math.min(N - 1, k | 0), v = lerp(s[i], s[i + 1], k - i) / s[N]; return (x < 0 ? -1 : 1) * (back ? 2 - v : v); }; }
/** The front outline of a 3D garment on a grid, read the same way as a photo. */
export function outlineOf(g: THREE.BufferGeometry, K = 300) {
  const p = g.attributes.position, ix = g.index!.array; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i < p.count; i++) { x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); }
  const w = Math.ceil((x1 - x0) * K) + 1, h = Math.ceil((y1 - y0) * K) + 1, on = new Uint8Array(w * h), X = (i: number) => (p.getX(i) - x0) * K, Y = (i: number) => (y1 - p.getY(i)) * K;
  for (let i = 0; i < ix.length; i += 3) { const a = [X(ix[i]), Y(ix[i])], b = [X(ix[i + 1]), Y(ix[i + 1])], c = [X(ix[i + 2]), Y(ix[i + 2])], d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); for (const q of [a, b, c]) on[Math.round(q[1]) * w + Math.round(q[0])] = 1; if (Math.abs(d) < 1e-9) continue; for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) { const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; if (u >= -0.01 && v >= -0.01 && u + v <= 1.01) on[y * w + x] = 1; } }
  const shape: Shape = { w, h, on }; return { shape, x0, y1, K };
}
/** The body as a tube: how far out the skin lies, by height and direction. The arms are left out. */
function girth(body: THREE.BufferGeometry) { const p = body.attributes.position, Y0 = -0.16, DY = 0.02, NY = 32, NA = 24, r = new Float32Array(NY * NA); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), j = Math.round((y - Y0) / DY); if (Math.abs(x) > 0.27 || j < 0 || j >= NY) continue; const a = ((Math.round((Math.atan2(x, z) / (2 * Math.PI)) * NA) % NA) + NA) % NA, d = Math.hypot(x, z); for (const jj of [j - 1, j, j + 1]) for (const aa of [a, (a + 1) % NA, (a + NA - 1) % NA]) if (jj >= 0 && jj < NY) r[jj * NA + aa] = Math.max(r[jj * NA + aa], d * (aa === a ? 1 : 0.96)); }
  return (x: number, y: number, z: number) => { const a = (((Math.atan2(x, z) / (2 * Math.PI)) * NA) + NA) % NA, b = clamp((y - Y0) / DY, 0, NY - 1.001), i = a | 0, j = b | 0, f = a - i, k = b - j, at = (n: number, o: number) => r[n * NA + (o % NA)]; return lerp(lerp(at(j, i), at(j, i + 1), f), lerp(at(j + 1, i), at(j + 1, i + 1), f), k); }; }
const EASE: Record<string, number> = { slim: 1, regular: 1.04, relaxed: 1.1, oversized: 1.16, baggy: 1.16 };
/** Points of the 3D garment in metres, x to the right as seen from the front. */
export function pointsOf(g: THREE.BufferGeometry): Points | null { const o = outlineOf(g), s = fromOutline("top", o.shape); return s && Object.fromEntries(Object.entries(s).map(([k, v]) => [k, [o.x0 + (v[0] * o.shape.w) / o.K, o.y1 - (v[1] * o.shape.h) / o.K] as P])); }
/**
 * `on` holds the points on the photo in pixels, or null when nobody has set them; then only the length is mended.
 * `longest` is how low a hem may come.
 */
export function fitTop(g: THREE.BufferGeometry, body: THREE.BufferGeometry, m: Manifest, who: Who, on: Points | null, cut: string, size: P): Fitted | null {
  const S = pointsOf(g); if (!S) return null; const p = g.attributes.position, n = p.count, arm = armOf(m, who), out = outlineOf(g), wide = S.shR[0] - S.shL[0], shY = (S.shL[1] + S.shR[1]) / 2, uaY = (S.uaL[1] + S.uaR[1]) / 2, hemY = (S.hemL[1] + S.hemR[1]) / 2;
  const scale = on ? (wide * (EASE[cut] ?? 1.04)) / far(on.shL, on.shR) : 0, long = on ? ((on.hemL[1] + on.hemR[1]) / 2 - (on.shL[1] + on.shR[1]) / 2) * scale : 0, hem = Math.min(hemY, on ? clamp(shY - long, -0.07, 0.12) : 0.03), from = uaY - 0.04;
  // Which vertices belong to a sleeve: beyond the shoulder seam, and below the underarm beyond the gap between sleeve and body.
  const beyond = (x: number, y: number) => { const [a, b] = x < 0 ? [S.shL, S.uaL] : [S.shR, S.uaR], X = Math.abs(x), bx = Math.abs(b[0]); if (y < b[1]) return (X - bx) * 0.94 + (y - b[1]) * 0.35; const dx = bx - Math.abs(a[0]), dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return ((X - Math.abs(a[0])) * -dy + (y - a[1]) * dx) / l; };
  const sleeved = new Float32Array(n), T = new Float32Array(n), side = new Float32Array(n); let end = 0; const starts: number[] = [];
  for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i), d = beyond(x, y); sleeved[i] = ease(-0.012, 0.012, d); if (d > -0.012) { const q = arm.place(x, y, p.getZ(i)); T[i] = q.t; side[i] = q.side; if (d > 0) end = Math.max(end, q.t); if (Math.abs(d) < 0.02 && y > uaY - 0.01) starts.push(q.t); } }
  const start = starts.length ? starts.reduce((a, b) => a + b, 0) / starts.length : 0, armLong = end - start, drawn = on ? ["L", "R"].reduce((s, k) => { const r = mix(on["sh" + k], on["ua" + k], 0.5), c = mix(on["co" + k], on["ci" + k], 0.5), e = mix(on["el" + k], mix(on["ua" + k], on["ci" + k], 0.5), 0.5); return s + (far(r, e) + far(e, c)) / 2; }, 0) * scale : armLong, share = drawn > armLong * 0.88 ? 1 : clamp(drawn / armLong, 0.12, 1);
  // Half width and depth of the body part at every height, for wrapping the photo around it.
  const NB = 60, lo = hemY - 0.01, hi = out.y1 + 0.01, bins = Array.from({ length: NB }, () => ({ x: 0, a: 9, b: -9 })), bin = (y: number) => clamp(Math.floor(((y - lo) / (hi - lo)) * NB), 0, NB - 1); for (let i = 0; i < n; i++) if (sleeved[i] < 0.5) for (let j = bin(p.getY(i)) - 1, e = j + 2; j <= e; j++) if (bins[j]) { const q = bins[j]; q.x = Math.max(q.x, Math.abs(p.getX(i))); q.a = Math.min(q.a, p.getZ(i)); q.b = Math.max(q.b, p.getZ(i)); }
  const waves = bins.map(q => curve(Math.max(0.03, q.x), Math.max(0.02, (q.b - q.a) / 2))), neckTop = Math.max(S.neckL[1], S.neckR[1]);
  // The lowest place of the shape in every direction, so the new hem is level all the way round.
  const NA = 16, dir = (x: number, z: number) => (((Math.atan2(x, z) / (2 * Math.PI)) * NA) % NA + NA) % NA, rim = new Float32Array(NA).fill(9); for (let i = 0; i < n; i++) if (sleeved[i] < 0.5) { const a = Math.round(dir(p.getX(i), p.getZ(i))) % NA; rim[a] = Math.min(rim[a], p.getY(i)); } const rimAt = (x: number, z: number) => { const a = dir(x, z), k = a | 0, v = lerp(rim[k], rim[(k + 1) % NA], a - k); return v > 1 ? hemY : v; };
  const pos = new Float32Array(n * 3), tight = new Float32Array(n * 3), uv = new Float32Array(n * 3), over = new Float32Array(n), skin = girth(body), was = g.attributes.tight;
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = sleeved[i], torso = 1 - w;
    for (const [src, dst, room] of [[p, pos, 0.024], [was, tight, 0.01]] as const) { const X = src.getX(i), Y = src.getY(i), Z = src.getZ(i); let y2 = Y, k = 1; if (torso > 0 && Y < from) { y2 = lerp(Y, from - Math.min(1, (from - Y) / (from - rimAt(X, Z))) * (from - hem), torso); const r = Math.hypot(X, Z), need = skin(X, y2, Z) + room; if (r < need) k = lerp(1, need / (r || 1), torso * ease(from, from - 0.08, Y)); } const cz = 0.005, nr = Math.hypot(X, Z - cz), pull = torso * ease(shY - 0.02, neckTop, Y) * ease(0.17, 0.09, nr) * 0.55, nk = nr > 0.074 ? lerp(1, 0.074 / nr, pull) : 1; dst[i * 3] = X * k * nk; dst[i * 3 + 1] = y2; dst[i * 3 + 2] = (Z * k - cz) * nk + cz; }
    over[i] = w > 0.5 ? (T[i] - start) / (armLong * share) : 0;
    if (!on) continue; const q = bins[bin(y)], s = lerp(waves[bin(y)](x, z - (q.a + q.b) / 2), clamp(x / (q.x || 1), -1, 1), ease(uaY, shY, y)), back = Math.abs(s) > 1, u = clamp(back ? Math.sign(s) * (2 - Math.abs(s)) : s, -1, 1) * 0.97;
    let l: P, r: P, bow = 0; if (y < uaY) { const t = clamp((uaY - y) / (uaY - hemY)); l = mix(on.uaL, on.hemL, t); r = mix(on.uaR, on.hemR, t); bow = (on.hemF[1] - (on.hemL[1] + on.hemR[1]) / 2) * t * (1 - u * u); } else if (y < shY) { const t = (y - uaY) / (shY - uaY); l = mix(on.uaL, on.shL, t); r = mix(on.uaR, on.shR, t); } else { const t = clamp((y - shY) / (neckTop - shY || 1)); l = mix(on.shL, on.neckL, t); r = mix(on.shR, on.neckR, t); }
    let at = mix(l, r, (u + 1) / 2); at = [at[0], at[1] + bow]; let face = back ? 0.12 - (Math.abs(s) - 1) * 2.1 : 1; if (y > uaY && g.attributes.normal.getZ(i) < 0) face = Math.min(face, g.attributes.normal.getZ(i));
    // Down the middle the photo keeps one even scale from the neckline to the hem, so a print is not squashed.
    { const t = clamp((S.neckF[1] - pos[i * 3 + 1]) / (S.neckF[1] - hem)), k = (1 - Math.pow(Math.abs(u), 5)) * (z > 0 || y < uaY ? 1 : 0); at = [at[0], lerp(at[1], lerp(on.neckF[1] + far(on.neckL, on.neckR) * 0.07, on.hemF[1], t), k)]; }
    if (w > 0) { const k = x < 0 ? "L" : "R", t = clamp(over[i] || (T[i] - start) / (armLong * share)), sb = side[i], hid = Math.abs(sb) > 1, v = clamp(hid ? Math.sign(sb) * (2 - Math.abs(sb)) : sb, -1, 1) * 0.94, ei = mix(on["ua" + k], on["ci" + k], 0.5), a = along([on["sh" + k], on["el" + k], on["co" + k]], t * 0.985), b = along([on["ua" + k], ei, on["ci" + k]], t * 0.985), q2 = mix(a, b, (v + 1) / 2); at = mix(at, q2, w); face = lerp(face, hid ? 0.12 - (Math.abs(sb) - 1) * 1.2 : 1, w); }
    uv[i * 3] = at[0] / size[0]; uv[i * 3 + 1] = 1 - at[1] / size[1]; uv[i * 3 + 2] = face;
  }
  const shape = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) shape.setAttribute(k, a); shape.setAttribute("position", new THREE.BufferAttribute(pos, 3)); shape.setAttribute("tight", new THREE.BufferAttribute(tight, 3)); shape.setAttribute("over", new THREE.BufferAttribute(over, 1)); if (on) shape.setAttribute("photo", new THREE.BufferAttribute(uv, 3)); shape.setIndex(g.index); shape.boundingSphere = g.boundingSphere;
  return { shape, hem, sleeve: start + armLong * share };
}
/** Wraps the photo of trousers around each leg by the curve of the cloth, so nothing is smeared at the sides. The shape itself is left as it is. */
export function fitBottom(g: THREE.BufferGeometry, on: Points, size: P): THREE.BufferGeometry | null {
  const o = outlineOf(g), s = fromOutline("bottom", o.shape); if (!s) return null; const Y = (k: string) => o.y1 - (s[k][1] * o.shape.h) / o.K, mid = Y("crotch"), top = o.y1, low = Y("hoL"), p = g.attributes.position, n = p.count, uv = new Float32Array(n * 3), NB = 60;
  const table = (which: (x: number, y: number) => boolean) => { const b = Array.from({ length: NB }, () => ({ x0: 9, x1: -9, z0: 9, z1: -9 })); for (let i = 0; i < n; i++) { const x = p.getX(i), y = p.getY(i); if (!which(x, y)) continue; const k = clamp(Math.floor(((y - low) / (top - low)) * NB), 0, NB - 1); for (const j of [k - 1, k, k + 1]) if (b[j]) { const q = b[j]; q.x0 = Math.min(q.x0, x); q.x1 = Math.max(q.x1, x); q.z0 = Math.min(q.z0, p.getZ(i)); q.z1 = Math.max(q.z1, p.getZ(i)); } } return b.map(q => ({ cx: (q.x0 + q.x1) / 2, cz: (q.z0 + q.z1) / 2, f: curve(Math.max(0.03, (q.x1 - q.x0) / 2), Math.max(0.03, (q.z1 - q.z0) / 2)) })); };
  const all = table((_, y) => y > mid - 0.05), legs = { L: table((x, y) => x < 0 && y < mid + 0.05), R: table((x, y) => x >= 0 && y < mid + 0.05) }, wrap = (s: number) => clamp(Math.abs(s) > 1 ? Math.sign(s) * (2 - Math.abs(s)) : s, -1, 1) * 0.965;
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = x < 0 ? "L" : "R", b = clamp(Math.floor(((y - low) / (top - low)) * NB), 0, NB - 1), w = ease(mid - 0.035, mid + 0.035, y); let at: P = [0, 0], back = 0;
    const atCrotch = (e: string): P => { const a = on["waist" + e], c = on["ko" + e]; return mix(a, c, clamp((on.crotch[1] - a[1]) / (c[1] - a[1] || 1))); };
    if (w < 1) { const q = legs[k][b], v = q.f(x - q.cx, z - q.cz), u = wrap(v), t = clamp((mid - y) / (mid - low)), outer = along([atCrotch(k), on["ko" + k], on["ho" + k]], t), inner = along([on.crotch, on["ki" + k], on["hi" + k]], t); at = k === "L" ? mix(outer, inner, (u + 1) / 2) : mix(inner, outer, (u + 1) / 2); back = Math.abs(v); }
    if (w > 0) { const q = all[b], v = q.f(x - q.cx, z - q.cz), u = wrap(v), t = clamp((y - mid) / (top - mid)), l = mix(atCrotch("L"), on.waistL, t), r = mix(atCrotch("R"), on.waistR, t); at = mix(at, mix(l, r, (u + 1) / 2), w); back = lerp(back, Math.abs(v), w); }
    uv[i * 3] = at[0] / size[0]; uv[i * 3 + 1] = 1 - at[1] / size[1]; uv[i * 3 + 2] = back > 1 ? -1 : 1;
  }
  const out = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a); out.setAttribute("photo", new THREE.BufferAttribute(uv, 3)); out.setIndex(g.index); out.boundingSphere = g.boundingSphere; return out;
}
