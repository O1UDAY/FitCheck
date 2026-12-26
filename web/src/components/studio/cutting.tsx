"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { clearColour, cutOut, polygon, stroke, type Mask } from "@/lib/studio/cut";
import type { P } from "@/lib/studio/points";
import { Pick, toast, useUndoKeys } from "../ui";
import { Slide, View } from "./view";
const TOOLS = ["Clear background", "Outline", "Erase", "Bring back"] as const, HELP: Record<(typeof TOOLS)[number], string> = {
  "Clear background": "Press a plain area around the garment. Everything of that colour that touches it is cleared.", Outline: "Press along the edge of the garment, point by point. Then choose what to do with the shape.", Erase: "Paint over what does not belong to the garment.", "Bring back": "Paint over parts of the garment that went missing.",
};
/** Cuts a garment out by hand. The mask is changed in place, and the photo itself never is. */
export function Cutting({ src, mask, onChange }: { src: HTMLCanvasElement; mask: Mask; onChange: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null), ring = useRef<HTMLSpanElement>(null), [tool, setTool] = useState<(typeof TOOLS)[number]>("Clear background"), [size, setSize] = useState(0.03), [tol, setTol] = useState(14), [line, setLine] = useState<P[]>([]), [clean, setClean] = useState(false), undo = useRef<ImageData[]>([]), [n, setN] = useState(0);
  const w = src.width, h = src.height, mg = useCallback(() => mask.getContext("2d", { willReadFrequently: true })!, [mask]);
  const draw = useCallback(() => { const c = ref.current; if (!c) return; const g = c.getContext("2d")!; g.clearRect(0, 0, w, h); if (clean) { g.drawImage(cutOut(src, mask), 0, 0); return; } g.globalAlpha = 1; g.drawImage(mask, 0, 0); g.globalCompositeOperation = "source-in"; g.drawImage(src, 0, 0); g.globalCompositeOperation = "destination-over"; g.globalAlpha = 0.16; g.drawImage(src, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; }, [src, mask, w, h, clean]);
  useEffect(draw, [draw]);
  const keep = () => { undo.current.push(mg().getImageData(0, 0, w, h)); if (undo.current.length > 8) undo.current.shift(); setN(undo.current.length); }, back = () => { const d = undo.current.pop(); if (!d) return; mg().putImageData(d, 0, 0); setN(undo.current.length); draw(); onChange(); };
  useUndoKeys(() => (line.length ? setLine(l => l.slice(0, -1)) : back()), () => {});
  const at = (x: number, y: number): P => { const r = ref.current!.getBoundingClientRect(); return [((x - r.left) / r.width) * w, ((y - r.top) / r.height) * h]; };
  const down = (e: React.PointerEvent, pan: boolean) => {
    if (e.button || pan) return; e.preventDefault(); const p = at(e.clientX, e.clientY);
    if (tool === "Outline") return setLine(l => [...l, p]);
    keep(); if (tool === "Clear background") { const got = clearColour(src, mask, [p], tol); if (!got) { undo.current.pop(); setN(undo.current.length); toast("That area is already clear."); } draw(); onChange(); return; }
    const how = tool === "Erase" ? "cut" : "restore", r = size * Math.max(w, h); let last = p; stroke(mask, p, p, r, how); draw();
    const mv = (v: PointerEvent) => { const q = at(v.clientX, v.clientY); stroke(mask, last, q, r, how); last = q; draw(); }, up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); onChange(); }; addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  };
  const close = (how: "keep" | "cut" | "restore") => { if (line.length < 3) return toast("Press at least three points first."); keep(); polygon(mask, line, how); setLine([]); draw(); onChange(); }, brush = tool === "Erase" || tool === "Bring back";
  const hover = (e: React.PointerEvent) => { const s = ring.current; if (!s || !brush) return; const r = ref.current!.getBoundingClientRect(); s.style.left = `${e.clientX - r.left}px`; s.style.top = `${e.clientY - r.top}px`; s.style.width = s.style.height = `${(size * Math.max(w, h) * r.width) / w}px`; };
  return <div className="ps-split"><View w={w} h={h} label="Photo of the garment">{pan => <><canvas ref={ref} width={w} height={h} className="ps-canvas ps-check" style={{ touchAction: "none", cursor: pan ? "grab" : brush ? "none" : "crosshair" }} aria-label="Garment photo. What will be removed looks faint" onPointerDown={e => down(e, pan)} onPointerMove={hover} />{brush && !pan && <span ref={ring} className="ps-ring" />}{line.length > 0 && <svg className="ps-line" viewBox={`0 0 ${w} ${h}`} aria-hidden><polygon points={line.map(p => p.join()).join(" ")} />{line.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={w * 0.006} />)}</svg>}</>}</View>
    <div className="ps-side"><Pick label="Cutting tool" all={TOOLS} value={tool} onChange={t => { setTool(t); setLine([]); }} /><p className="mid">{HELP[tool]}</p>
      {tool === "Clear background" && <Slide label="How different the colour may be" min={4} max={60} step={1} value={tol} onChange={setTol} />}{brush && <Slide label="Brush size" min={0.005} max={0.12} step={0.001} value={size} onChange={setSize} />}
      {tool === "Outline" && <div className="grid gap-2"><button type="button" className="btn sm" disabled={line.length < 3} onClick={() => close("keep")}>Keep only the inside</button><div className="grid grid-cols-2 gap-2"><button type="button" className="btn line sm" disabled={line.length < 3} onClick={() => close("cut")}>Remove inside</button><button type="button" className="btn line sm" disabled={line.length < 3} onClick={() => close("restore")}>Bring back inside</button></div><button type="button" className="lnk justify-self-start" disabled={!line.length} onClick={() => setLine(l => l.slice(0, -1))}>Remove last point</button></div>}
      <div className="flex flex-wrap gap-x-5"><button type="button" className="lnk" disabled={!n} onClick={back}>Undo</button><button type="button" className="lnk" onClick={() => { keep(); const g = mg(); g.fillStyle = "#000"; g.fillRect(0, 0, w, h); setLine([]); draw(); onChange(); }}>Start over</button></div><label className="chk"><input type="checkbox" checked={clean} onChange={e => setClean(e.target.checked)} />Show the finished edge</label></div></div>;
}
