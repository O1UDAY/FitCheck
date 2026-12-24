"use client";
import { useGLTF, useTexture } from "@react-three/drei";
import { Component, type ReactNode, Suspense, useMemo } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { boxOf } from "@/lib/figure";
import { imageOf, slotOf, type Item } from "@/lib/items";
export function hasWebGL() { if (new URLSearchParams(location.search).has("nogl")) return false; try { const c = document.createElement("canvas"), g = c.getContext("webgl2"); g?.getExtension("WEBGL_lose_context")?.loseContext(); return !!g; } catch { return false; } }
/** Shows the fallback when a scene or one 3D file fails, so the page keeps working. */
export class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } render() { return this.state.bad ? this.props.fallback : this.props.children; } }
/** Soft studio reflections made in code, so no picture has to be fetched. */
export function lightRoom(gl: THREE.WebGLRenderer, scene: THREE.Scene, level: number) { const p = new THREE.PMREMGenerator(gl); scene.environment = p.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = level; p.dispose(); }
const REAL: Record<string, [number, number]> = { sneakers: [0.3, 0.167], boots: [0.3, 0.254], loafers: [0.29, 0.15], bag: [0.4, 0.435], watch: [0.055, 0.11] }, WIDE: Partial<Record<string, number>> = { shoes: 0.3, hand: 0.4, wrist: 0.055, head: 0.2, jewellery: 0.1, gloves: 0.16 };
/** Rough size in metres, for display only. */
export function sizeOf(i: Item): [number, number] { const b = boxOf(i); if (i.sample_key) return REAL[i.sample_key] ?? [b[2] / 1000, b[3] / 1000]; const w = WIDE[slotOf(i)] ?? b[2] / 1000; return [w, slotOf(i) === "shoes" ? 0.2 : (w * b[3]) / b[2]]; }
type PieceProps = { w: number; h: number; order?: number; tint?: string };
/** A flat cutout, fitted inside w by h without stretching. */
export function Photo({ src, w, h, order }: PieceProps & { src: string }) {
  const map = useTexture(src), im = map.image as { width: number; height: number }, k = Math.min(w / im.width, h / im.height);
  return <mesh castShadow renderOrder={order == null ? 0 : order - 900} position-z={order == null ? 0 : order / 1500}><planeGeometry args={[im.width * k, im.height * k]} /><meshStandardMaterial map={map} alphaTest={0.4} side={THREE.DoubleSide} roughness={0.9} depthFunc={order == null ? THREE.LessEqualDepth : THREE.AlwaysDepth} /></mesh>;
}
export function Model({ src, w, h }: PieceProps & { src: string }) {
  const { scene } = useGLTF(src, false), { copy, k, c } = useMemo(() => { const copy = scene.clone(true), b = new THREE.Box3().setFromObject(copy), s = b.getSize(new THREE.Vector3()); copy.traverse(o => { o.castShadow = true; }); return { copy, k: Math.min(w / (s.x || 1), h / (s.y || 1)), c: b.getCenter(new THREE.Vector3()) }; }, [scene, w, h]);
  return <group scale={k}><primitive object={copy} position={[-c.x, -c.y, -c.z]} /></group>;
}
/** Photos hang as small copies. Only the piece in your hand loads its full picture. */
export function Piece({ item, w, h, sharp }: PieceProps & { item: Item; sharp?: boolean }) {
  const small = imageOf(item) ? <Photo src={imageOf(item) + "?w=512"} w={w} h={h} /> : null, flat = small && sharp ? <Suspense fallback={small}><Photo src={imageOf(item)} w={w} h={h} /></Suspense> : small;
  return <Suspense fallback={null}>{item.model_file ? <Guard fallback={flat}><Model src={`/api/files/${item.model_file}`} w={w} h={h} /></Guard> : flat}</Suspense>;
}
