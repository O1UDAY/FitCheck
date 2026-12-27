"use client";
import { useEffect, useRef, useState } from "react";
import { mutate } from "swr";
import { api, toBlob, useApi } from "@/lib/client";
import { askRedraw, finishRedraw, newSeed, type Kind, type RedrawInfo } from "@/lib/redraw";
import { hasAlpha } from "@/lib/vision/cutout";
import { Modal, toast } from "./ui";
export type Shot = { n: number; state: "drawing" | "ready" | "failed"; url?: string; canvas?: HTMLCanvasElement; error?: string };
export const useRedraw = () => useApi<RedrawInfo>("redraw").data ?? { on: false, agreed: null, left: 0 };
export async function allowRedraw(yes: boolean) { await api("profile", "PATCH", { redraw: yes }); await mutate("redraw"); }
export function RedrawAsk({ onAnswer }: { onAnswer: (yes: boolean) => void }) {
  const [busy, setBusy] = useState(false), answer = async (yes: boolean) => { setBusy(true); try { await allowRedraw(yes); onAnswer(yes); } catch (e) { toast(e); } setBusy(false); };
  return <section className="panel grid gap-3" aria-label="Shop pictures"><h2>Make your clothes look like shop pictures?</h2><p>An image AI at Cloudflare can redraw each piece ironed and straight. Only the cut out garment is sent, without you or your room. Cloudflare says it does not keep the pictures or train on them.</p><p className="mid text-sm">You compare every result with your own photo before it is used. You can change this in Account.</p><div className="flex flex-wrap gap-3"><button type="button" className="btn" disabled={busy} onClick={() => answer(true)}>Allow and redraw</button><button type="button" className="btn line" disabled={busy} onClick={() => answer(false)}>No, keep my photos</button></div></section>;
}
/** Both pictures next to each other. Nothing is chosen for the person. */
export function Compare({ mine, shot, onUse, onAgain, onKeep }: { mine?: string; shot: Shot; onUse: () => void; onAgain: () => void; onKeep: () => void }) {
  return <section className="grid gap-3" aria-label="Compare the pictures"><div className="grid grid-cols-2 gap-3">
    <figure className="grid gap-1"><span className="tile shop-tile">{mine && <img src={mine} alt="Your cutout" />}</span><figcaption className="text-sm">Your photo</figcaption></figure>
    <figure className="grid gap-1"><span className="tile shop-tile">{shot.state === "ready" ? <img src={shot.url} alt="Redrawn picture" /> : shot.state === "drawing" ? <span className="sk absolute inset-0" /> : <span className="mid text-sm p-4 text-center">No picture</span>}</span><figcaption className="text-sm">Redrawn</figcaption></figure></div>
    {shot.state === "drawing" && <p role="status">Redrawing it as a shop picture. This takes about 15 seconds, or up to a minute the first time.</p>}{shot.state === "failed" && <p className="err" role="alert">{shot.error}</p>}{shot.state === "ready" && <p className="text-sm">The AI can change small things. Small lettering often comes out wrong. Check the logo, print, pockets and buttons before you use it.</p>}
    <div className="flex flex-wrap gap-3">{shot.state === "ready" && <button type="button" className="btn" onClick={onUse}>Use this</button>}{shot.state !== "drawing" && <button type="button" className="btn line" onClick={onAgain}>Try again</button>}<button type="button" className="btn line" onClick={onKeep}>Keep my photo</button></div></section>;
}
/** The whole flow behind one button, for a piece that already has a cutout. */
export function RedrawButton({ load, kind, onUse, className = "lnk" }: { load: () => Promise<HTMLCanvasElement>; kind: Kind; onUse: (b: Blob) => Promise<void> | void; className?: string }) {
  const info = useRedraw(), [open, setOpen] = useState(false), [mine, setMine] = useState<string>(), [shot, setShot] = useState<Shot | null>(null), turn = useRef(0), cut = useRef<HTMLCanvasElement | null>(null), urls = useRef<string[]>([]);
  const clear = () => { turn.current++; urls.current.forEach(u => URL.revokeObjectURL(u)); urls.current = []; cut.current = null; }, close = () => { clear(); setOpen(false); setShot(null); setMine(undefined); };
  useEffect(() => clear, []);
  const url = async (c: HTMLCanvasElement) => { const u = URL.createObjectURL(await toBlob(c)); urls.current.push(u); return u; };
  const draw = async () => { const n = ++turn.current; setShot({ n, state: "drawing" }); try { const c = cut.current ?? await load(); if (n !== turn.current) return; if (!hasAlpha(c)) throw new Error("This picture still has its background, so it is not sent. Cut the piece out first."); if (!cut.current) { cut.current = c; setMine(await url(c)); } const out = await finishRedraw(await askRedraw(c, kind, newSeed()), c); if (n !== turn.current) return; setShot({ n, state: "ready", canvas: out, url: await url(out) }); } catch (e) { if (n === turn.current) setShot({ n, state: "failed", error: (e as Error).message }); } void mutate("redraw"); };
  if (!info.on || !kind.subcategory || kind.category === "basics") return null;
  return <><button type="button" className={className} onClick={() => { setOpen(true); if (info.agreed) void draw(); }}>Make a shop picture</button>
    <Modal open={open} onClose={close} title="Shop picture" width={640}>{!info.agreed ? <RedrawAsk onAnswer={yes => { if (yes) void draw(); else close(); }} /> : shot && <Compare mine={mine} shot={shot} onKeep={close} onAgain={draw} onUse={async () => { try { await onUse(await toBlob(shot.canvas!)); close(); } catch (e) { toast(e); } }} />}</Modal></>;
}
