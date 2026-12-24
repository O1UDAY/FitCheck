// 2.5D garments for the 3D templates. A photo cutout carries no true 3D shape, so each
// piece is a shallow relief: a plane pushed out by its depth map and lit by its normal map.
import * as THREE from 'three';
import { src, FORM_BOX, byId } from './kit.js';
const loader = new THREE.TextureLoader(), cache = {};
export const loads = { total: 0, done: 0, on: null };
const tex = (n, map, srgb) => cache[n + map] ??= (() => { loads.total++; const fin = () => { loads.done++; loads.on?.(loads.done / loads.total); }; const t = loader.load(src(n, map), fin, undefined, fin); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
const ROUGH = { leather: .38, loafers: .2, boots: .45, watch: .25, sunglasses: .18, bag: .5, sneakers: .55, form: .5 };
export function relief(name, w, h, { depth = .07, back = true } = {}) {
  const key = name.replace('_front', ''), geo = new THREE.PlaneGeometry(w, h, 40, Math.max(12, Math.min(90, Math.round(40 * h / w))));
  const mat = new THREE.MeshStandardMaterial({ map: tex(name, 'albedo', true), normalMap: tex(name, 'normal'), displacementMap: tex(name, 'depth'), displacementScale: depth, alphaTest: .5, shadowSide: THREE.DoubleSide, roughness: ROUGH[key] ?? .88, metalness: key === 'watch' ? .35 : 0 });
  const g = new THREE.Group(), front = new THREE.Mesh(geo, mat); front.castShadow = front.receiveShadow = true; g.add(front); g.userData.front = front;
  if (back) mat.side = THREE.DoubleSide;
  return g;
}
// catalogue proportions in metres
const REAL = { sneakers: [.30, .167], boots: [.30, .254], loafers: [.29, .15], bag: [.40, .435], watch: [.055, .11] };
export const sizeOf = it => REAL[it.id] || [it.box[2] / 1000, it.box[3] / 1000];
export const piece = (it, o) => { const [w, h] = sizeOf(it), g = relief(it.id, w, h, { depth: Math.min(.075, w * .16), ...o }); g.userData.id = it.id; return g; };
/** The dressed studio form. Layers are painted in order so cloth never cuts through cloth. */
export function figure(outfit) {
  const root = new THREE.Group(), nodes = {}, place = (m, b, a = {}) => { m.position.set((b[0] + b[2] / 2 - 500 + (a.x || 0)) / 1000, (1772 - b[1] - b[3] / 2 - (a.y || 0)) / 1000, 0); m.rotation.z = -(a.r || 0) * Math.PI / 180; m.scale.setScalar(a.s || 1); };
  const paint = (g, z) => { const f = g.userData.front; f.receiveShadow = false; f.renderOrder = -900 + z; f.material.depthFunc = THREE.AlwaysDepth; f.position.z = z / 1500; };
  const form = relief('form', .57, 1.72, { depth: .13, back: false }); place(form, FORM_BOX); form.userData.front.material.color.setScalar(.72); paint(form, 0); root.add(form);
  const draw = e => { const keep = new Set(); for (const it of outfit.items) { keep.add(it.id); let n = nodes[it.id]; if (!n) { n = nodes[it.id] = relief(it.worn, it.box[2] / 1000, it.box[3] / 1000, { depth: it.group === 'Accessories' ? .05 : .13, back: false }); root.add(n); n.userData.drop = e?.detail?.on === it.id ? 1 : 0; } place(n, it.box, outfit.adj[it.id]); n.userData.y = n.position.y; paint(n, outfit.z(it)); } for (const k in nodes) if (!keep.has(k)) { root.remove(nodes[k]); delete nodes[k]; } };
  outfit.addEventListener('change', draw); draw(); root.userData.tick = dt => { for (const k in nodes) { const n = nodes[k], u = n.userData; if (u.drop > .001) { u.drop *= Math.exp(-dt * 9); n.position.y = u.y + u.drop * .16; } } }; return root;
}
export function start(canvas, { alpha = false } = {}) {
  if (new URLSearchParams(location.search).has('nogl')) return null;
  try { const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; return r; } catch { return null; }
}
/** Runs only while visible, and lowers the pixel ratio if frames are slow. */
export function loop(renderer, camera, frame, onresize) {
  const small = matchMedia('(max-width:820px)').matches; let ratio = Math.min(devicePixelRatio, small ? 1.5 : 2), last = 0, slow = 0, seen = true, raf; const c = renderer.domElement;
  const size = () => { const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; onresize?.(w, h); camera.updateProjectionMatrix(); };
  const tick = t => { raf = requestAnimationFrame(tick); const dt = Math.min(.1, (t - last) / 1000); if (last && t - last > 34) { if (++slow > 40 && ratio > .75) { ratio = Math.max(.75, ratio - .25); slow = 0; size(); } } else slow = Math.max(0, slow - .5); last = t; frame(dt, t / 1000); };
  const set = () => { cancelAnimationFrame(raf); last = 0; if (seen && !document.hidden) raf = requestAnimationFrame(tick); }; new IntersectionObserver(e => { seen = e[0].isIntersecting; set(); }).observe(c); document.addEventListener('visibilitychange', set); new ResizeObserver(size).observe(c); size(); set();
}
export const damp = (a, b, l, dt) => THREE.MathUtils.damp(a, b, l, dt);
