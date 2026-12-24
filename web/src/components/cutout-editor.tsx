"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { canvas, within } from "@/lib/client";
import { applyMask, FULL, prepare, removeArea, type Crop } from "@/lib/vision/cutout";
import { Pick, toast } from "./ui";
/** Crop and turn. */
export function CropTool({ bmp, turn, crop, onChange }: { bmp: ImageBitmap; turn: number; crop: Crop; onChange: (turn: number, crop: Crop) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const p = prepare(bmp, turn, FULL), c = ref.current!, k = Math.min(1, 700 / Math.max(p.width, p.height)); c.width = p.width * k; c.height = p.height * k; c.getContext("2d")!.drawImage(p, 0, 0, c.width, c.height); }, [bmp, turn]);
  const drag = (e: React.PointerEvent, hx: number, hy: number) => {
    e.preventDefault(); e.stopPropagation(); const r = box.current!.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, o = crop, M = 0.06;
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - sx) / r.width, dy = (ev.clientY - sy) / r.height; let { x, y, w, h } = o;
      if (hx === 0 && hy === 0) { x = Math.min(1 - w, Math.max(0, x + dx)); y = Math.min(1 - h, Math.max(0, y + dy)); }
      if (hx < 0) { const n = Math.min(x + w - M, Math.max(0, x + dx)); w += x - n; x = n; } if (hx > 0) w = Math.min(1 - x, Math.max(M, w + dx));
      if (hy < 0) { const n = Math.min(y + h - M, Math.max(0, y + dy)); h += y - n; y = n; } if (hy > 0) h = Math.min(1 - y, Math.max(M, h + dy));
      onChange(turn, { x, y, w, h });
    }, up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  };
  const nudge = (e: React.KeyboardEvent, hx: number, hy: number) => { const d = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key]; if (!d) return; e.preventDefault(); const c = { ...crop }; if (hx < 0) { c.x = Math.max(0, c.x + d[0]); c.w = Math.max(0.06, c.w - d[0]); } else c.w = Math.min(1 - c.x, Math.max(0.06, c.w + d[0])); if (hy < 0) { c.y = Math.max(0, c.y + d[1]); c.h = Math.max(0.06, c.h - d[1]); } else c.h = Math.min(1 - c.y, Math.max(0.06, c.h + d[1])); onChange(turn, c); };
  return <div className="grid gap-4 justify-items-center"><div ref={box} className="relative inline-block touch-none max-w-full"><canvas ref={ref} className="block max-w-full max-h-[52dvh]" />
    <div className="absolute cursor-move" style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%`, boxShadow: "0 0 0 2px #fff,0 0 0 4000px rgba(0,0,0,.5)", clipPath: "none" }} onPointerDown={e => drag(e, 0, 0)}>{[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => <button key={`${x}${y}`} type="button" aria-label={`Crop corner, ${y < 0 ? "top" : "bottom"} ${x < 0 ? "left" : "right"}. Use the arrow keys to move it`} className="absolute size-11 grid place-items-center" style={{ left: x < 0 ? -22 : undefined, right: x > 0 ? -22 : undefined, top: y < 0 ? -22 : undefined, bottom: y > 0 ? -22 : undefined }} onPointerDown={e => drag(e, x, y)} onKeyDown={e => nudge(e, x, y)}><i className="block size-4 bg-white shadow" /></button>)}</div></div>
    <div className="flex flex-wrap gap-3 items-center justify-center"><button type="button" className="btn line sm" onClick={() => onChange((turn + 270) % 360, FULL)}>Turn left</button><button type="button" className="btn line sm" onClick={() => onChange((turn + 90) % 360, FULL)}>Turn right</button><label className="flex items-center gap-2 text-sm">Straighten<input type="range" min={-20} max={20} step={0.5} value={((turn + 45) % 90) - 45} onChange={e => onChange((Math.round(turn / 90) * 90 + Number(e.target.value) + 360) % 360, crop)} /></label></div></div>;
}
/** Paints garment back in or background out. The mask canvas is changed in place. */
export function BrushTool({ src, mask, onDone }: { src: HTMLCanvasElement; mask: HTMLCanvasElement; onDone: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), [mode, setMode] = useState<"Remove area" | "Erase" | "Restore">("Remove area"), [size, setSize] = useState(34), undo = useRef<ImageData[]>([]), [n, setN] = useState(0);
  const draw = useCallback(() => { const c = ref.current!, g = c.getContext("2d")!; c.width = src.width; c.height = src.height; g.globalAlpha = 0.18; g.drawImage(src, 0, 0); g.globalAlpha = 1; g.drawImage(applyMask(src, mask), 0, 0); }, [src, mask]);
  useEffect(draw, [draw]);
  const paint = (e: React.PointerEvent) => {
    const c = ref.current!, r = c.getBoundingClientRect(), k = c.width / r.width, m = mask.getContext("2d")!; undo.current.push(m.getImageData(0, 0, mask.width, mask.height)); if (undo.current.length > 12) undo.current.shift(); setN(undo.current.length);
    if (mode === "Remove area") { if (removeArea(src, mask, (e.clientX - r.left) * k, (e.clientY - r.top) * k)) { draw(); onDone(); } else { undo.current.pop(); setN(undo.current.length); toast("Nothing to remove there."); } return; }
    let last: [number, number] | null = null; const mv = (x: number, y: number) => { const p: [number, number] = [(x - r.left) * k, (y - r.top) * k]; m.globalCompositeOperation = mode === "Erase" ? "destination-out" : "source-over"; m.strokeStyle = "#000"; m.lineCap = "round"; m.lineWidth = size * k; m.filter = `blur(${k}px)`; m.beginPath(); m.moveTo(...(last ?? p)); m.lineTo(p[0] + 0.01, p[1]); m.stroke(); m.filter = "none"; m.globalCompositeOperation = "source-over"; last = p; draw(); };
    mv(e.clientX, e.clientY); const pm = (ev: PointerEvent) => within(document.body, ev.clientX, ev.clientY) && mv(ev.clientX, ev.clientY), up = () => { removeEventListener("pointermove", pm); removeEventListener("pointerup", up); onDone(); }; addEventListener("pointermove", pm); addEventListener("pointerup", up);
  };
  return <div className="grid gap-4 justify-items-center"><canvas ref={ref} className="max-w-full max-h-[52dvh] touch-none cursor-crosshair bg-[var(--tile)]" onPointerDown={paint} aria-label="Cutout. Press a part to remove it, or paint with a finger or mouse to erase or restore" />
    <div className="flex flex-wrap gap-4 items-center justify-center"><Pick label="Brush" all={["Remove area", "Erase", "Restore"] as const} value={mode} onChange={setMode} />{mode === "Remove area" ? <p className="mid text-sm">Press anything that does not belong, such as a chair or a hand.</p> : <label className="flex items-center gap-2 text-sm">Brush size<input type="range" min={6} max={90} value={size} onChange={e => setSize(+e.target.value)} /></label>}<button type="button" className="lnk" disabled={!n} onClick={() => { const d = undo.current.pop(); if (d) { mask.getContext("2d")!.putImageData(d, 0, 0); setN(undo.current.length); draw(); onDone(); } }}>Undo last change</button></div></div>;
}
export const fullMask = (c: HTMLCanvasElement) => { const m = canvas(c.width, c.height), g = m.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, 0, 0); g.globalCompositeOperation = "source-in"; g.fillStyle = "#000"; g.fillRect(0, 0, m.width, m.height); return m; };
