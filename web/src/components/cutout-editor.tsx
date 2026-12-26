"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { canvas, within } from "@/lib/client";
import { applyMask, removeArea } from "@/lib/vision/cutout";
import { Pick, toast } from "./ui";
export { CropTool } from "./crop-tool";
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
