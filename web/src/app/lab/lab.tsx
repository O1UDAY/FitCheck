"use client";
import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { Person, type Figure } from "@/components/three/person";
import { snapshot } from "@/lib/body/snapshot";
import { TYPES, type Category, type Item } from "@/lib/items";
import { wear } from "@/lib/body/wear";
import * as THREE from "three";
import { lightRoom } from "@/components/three/kit";
export default function Lab() { const [l, set] = useState<(Figure & { turn?: number })[]>([]); 
  useEffect(() => { (window as unknown as { shoot: unknown }).shoot = async (f: Figure, s: Parameters<typeof snapshot>[1]) => { let at: Record<string, number[]> = {}; const c = await snapshot({ solo: true, ...f }, s, (g, cam) => { const b = (g.userData.skeleton as THREE.Skeleton).bones, v = new THREE.Vector3(); at = Object.fromEntries(b.map(x => { x.getWorldPosition(v).project(cam); return [x.name, [((v.x + 1) / 2) * s.w, ((1 - v.y) / 2) * s.h]]; })); }); return { url: c.toDataURL("image/png"), at }; }; }, []);
  useEffect(() => { const q = new URLSearchParams(location.search).get("f"); if (q) queueMicrotask(() => set((JSON.parse(q) as (Figure & { turn?: number; pieces?: [string, string, string?][] })[]).map(f => f.pieces ? { ...f, ...wear(f.pieces.map(([subcategory, colour, fit], n) => ({ id: "" + n, subcategory, colour, fit: fit ?? "regular", category: (Object.keys(TYPES) as Category[]).find(c => subcategory in TYPES[c]), pattern: "plain", fabric: "", sample_key: "x" } as unknown as Item)), f.who) } : f))); }, []);
  const w = 0.82; return <div style={{ position: "fixed", inset: 0, background: "#dcd9d2", zIndex: 99 }}>{l.length > 0 && <Canvas shadows camera={{ position: [0, 1.15, l.length * 0.95 + 1.35], fov: Number(new URLSearchParams(location.search).get("fov") ?? 32) }} onCreated={s => { lightRoom(s.gl, s.scene, 0.55); s.camera.lookAt(0, Number(new URLSearchParams(location.search).get("y") ?? 0.9), 0); }}><directionalLight position={[2.5, 4, 3.5]} intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.02} /><directionalLight position={[-3, 2, 1]} intensity={0.5} />{l.map((f, i) => <group key={i} position-x={(i - (l.length - 1) / 2) * w} rotation-y={f.turn ?? 0}><Person figure={f} /></group>)}<mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial color="#dcd9d2" /></mesh></Canvas>}</div>; }
