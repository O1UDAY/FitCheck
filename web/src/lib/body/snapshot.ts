"use client";
import * as THREE from "three";
import { buildPerson, type Figure, prepare } from "@/components/three/person";
import { hasWebGL, lightRoom } from "@/components/three/kit";
type Shot = { w: number; h: number; /** Middle of the picture and how many metres it is tall. */ at?: [number, number, number]; tall?: number; from?: [number, number, number]; shadow?: boolean };
let kit: { gl: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null, queue: Promise<unknown> = Promise.resolve();
function studio() {
  if (kit) return kit; const gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.setClearColor(0, 0);
  const scene = new THREE.Scene(), key = new THREE.DirectionalLight("#fff6ea", 2.3), fill = new THREE.DirectionalLight("#dfe8ff", 0.65), rim = new THREE.DirectionalLight("#ffffff", 1.1); lightRoom(gl, scene, 0.55); key.position.set(2.4, 4.2, 4); fill.position.set(-3, 2.4, 2); rim.position.set(-1.5, 3, -3); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 2.4, bottom: -1.6 }); scene.add(key, fill, rim); return (kit = { gl, scene, cam: new THREE.PerspectiveCamera(20, 1, 0.05, 30) });
}
/** Photographs a figure off screen. Pictures are made one at a time, so a page full of outfits cannot overload the device. */
export function snapshot(f: Figure, s: Shot, also?: (g: THREE.Group, cam: THREE.PerspectiveCamera) => void): Promise<HTMLCanvasElement> {
  const job = queue.then(async () => {
    const { gl, scene, cam } = studio(), g = await buildPerson(f), at = s.at ?? [0, 0.87, 0], tall = s.tall ?? 1.95, far = tall / 2 / Math.tan((cam.fov * Math.PI) / 360), dir = new THREE.Vector3(...(s.from ?? [0, 0.02, 1])).normalize(); gl.setPixelRatio(1); gl.setSize(s.w, s.h, false); cam.aspect = s.w / s.h; cam.position.set(...at).addScaledVector(dir, far); cam.lookAt(...at); cam.updateProjectionMatrix(); await prepare({ gl, scene, camera: cam }, g); scene.add(g);
    try { gl.render(scene, cam); also?.(g, cam); const c = document.createElement("canvas"); c.width = s.w; c.height = s.h; c.getContext("2d")!.drawImage(gl.domElement, 0, 0); return c; } finally { scene.remove(g); g.userData.dispose(); }
  }); queue = job.catch(() => {}); return job;
}
const made = new Map<string, Promise<string>>();
/** The address of a finished picture of an outfit. The same outfit is only drawn once per visit. */
export function outfitPicture(f: Figure): Promise<string> { const k = JSON.stringify(f); let p = made.get(k); if (!p) { if (!hasWebGL()) return Promise.reject(new Error("no 3D")); if (made.size > 80) { const [old, was] = made.entries().next().value!; made.delete(old); was.then(u => URL.revokeObjectURL(u), () => {}); } p = snapshot(f, { w: 420, h: 1044 }).then(c => new Promise<string>((ok, no) => c.toBlob(b => (b ? ok(URL.createObjectURL(b)) : no(new Error("no picture"))), "image/webp", 0.9))); p.catch(() => made.delete(k)); made.set(k, p); } return p; }
