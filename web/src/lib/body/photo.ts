"use client";
import * as THREE from "three";
import type { Pose as Joints } from "../fitting/warp";
import type { Manifest, Who } from "./load";
/** Everything needed to dress a real photo in 3D: bones set to the joints in the photo, and the photo cut into what stays behind and in front of the clothes. */
export type PhotoRig = { skeleton: THREE.Skeleton; root: THREE.Group; scale: number; centre: number; ground: number };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Joint names follow the picture, so "l" is the figure's right side. */
export function photoRig(m: Manifest, who: Who, j: Joints): PhotoRig {
  const P = m.people[who], list = P.bones, at = (n: string) => V(...list.find(b => b.name === n)!.at), ankle = (j.lAnkle[1] + j.rAnkle[1]) / 2, face = (P.face.eyeL[1] * 0.6 + P.face.mouth[1] * 0.4), footY = at("foot.L").y, scale = (face - footY) / Math.max(40, ankle - j.nose[1]), centre = (j.lHip[0] + j.rHip[0] + j.lShoulder[0] + j.rShoulder[0]) / 4;
  const w = (k: string, z: number) => V((j[k][0] - centre) * scale, footY + (ankle - j[k][1]) * scale, z), side = { R: "l", L: "r" } as const;
  const sh = { L: w("rShoulder", at("upperarm01.L").z), R: w("lShoulder", at("upperarm01.R").z) }, hp = { L: w("rHip", at("upperleg01.L").z), R: w("lHip", at("upperleg01.R").z) }, sr = at("upperarm01.L"), hr = at("upperleg01.L"), EASE = 1.08;
  const kS = Math.min(1.25, Math.max(0.6, ((sh.L.x - sh.R.x) / (2 * sr.x)) * EASE)), kH = Math.min(1.3, Math.max(kS * 0.92, ((hp.L.x - hp.R.x) / (2 * hr.x)) * EASE)), sc = sh.L.clone().add(sh.R).multiplyScalar(0.5), hc = hp.L.clone().add(hp.R).multiplyScalar(0.5), tilt = Math.atan2(sh.L.y - sh.R.y, sh.L.x - sh.R.x), tiltH = Math.atan2(hp.L.y - hp.R.y, hp.L.x - hp.R.x), kY = (sc.y - hc.y) / (sr.y - hr.y);
  const trunk = (r: THREE.Vector3) => { const t = (r.y - hr.y) / (sr.y - hr.y), u = Math.min(1, Math.max(0, t)), kx = THREE.MathUtils.lerp(kH, kS, u), c = hc.clone().lerp(sc, t), rot = THREE.MathUtils.lerp(tiltH, tilt, u); return new THREE.Matrix4().makeTranslation(c.x, c.y, 0).multiply(new THREE.Matrix4().makeRotationZ(rot)).multiply(new THREE.Matrix4().makeScale(kx, kY, (1 + kx) / 2)).multiply(new THREE.Matrix4().makeTranslation(0, -r.y, 0)); };
  /** Turns, stretches and thins one limb so both of its ends land on the joints. */
  const limb = (a: THREE.Vector3, b: THREE.Vector3, A: THREE.Vector3, B: THREE.Vector3, k: number) => { const d = b.clone().sub(a), D = B.clone().sub(A), l = D.length() / d.length() - k; d.normalize(); D.normalize(); const S = new THREE.Matrix4().set(k + l * d.x * d.x, l * d.x * d.y, l * d.x * d.z, 0, l * d.x * d.y, k + l * d.y * d.y, l * d.y * d.z, 0, l * d.x * d.z, l * d.y * d.z, k + l * d.z * d.z, 0, 0, 0, 0, 1); return new THREE.Matrix4().makeTranslation(A.x, A.y, A.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(d, D))).multiply(S).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -a.z)); };
  const M = new Map<string, THREE.Matrix4>(), kL = (kS + 1) / 2;
  for (const s of ["L", "R"] as const) { const p = side[s], el = w(p + "Elbow", sh[s].z - 0.01), wr = w(p + "Wrist", sh[s].z + 0.05), kn = w(p + "Knee", hp[s].z + 0.01), an = w(p + "Ankle", at("foot." + s).z);
    const ua = limb(at("upperarm01." + s), at("lowerarm01." + s), sh[s], el, kL * 1.14), la = limb(at("lowerarm01." + s), at("wrist." + s), el, wr, kL * 1.06), ul = limb(at("upperleg01." + s), at("lowerleg01." + s), hp[s], kn, (kH + kL) / 2), ll = limb(at("lowerleg01." + s), at("foot." + s), kn, an, kL);
    M.set("upperarm01." + s, ua).set("upperarm02." + s, ua).set("lowerarm01." + s, la).set("lowerarm02." + s, la).set("wrist." + s, la).set("upperleg01." + s, ul).set("upperleg02." + s, ul).set("lowerleg01." + s, ll).set("lowerleg02." + s, ll);
    // Photos are taken from above foot height, so the feet are seen a little from the top.
    const f = at("foot." + s); M.set("foot." + s, new THREE.Matrix4().makeTranslation(an.x, an.y, an.z).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.3, s === "L" ? 0.12 : -0.12, 0))).multiply(new THREE.Matrix4().makeTranslation(-f.x, -f.y, -f.z))); }
  const root = new THREE.Group(), inv: THREE.Matrix4[] = [], bones = list.map(b => { const x = new THREE.Bone(), rest = V(...b.at); x.name = b.name; x.matrixAutoUpdate = false; x.matrix.copy(M.get(b.name) ?? trunk(rest)); inv.push(new THREE.Matrix4()); root.add(x); return x; });
  root.updateMatrixWorld(true); return { skeleton: new THREE.Skeleton(bones, inv), root, scale, centre, ground: footY + ankle * scale };
}
