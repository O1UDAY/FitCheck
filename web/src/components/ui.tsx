"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { imageOf, thumbOf, type Item } from "@/lib/items";

let push: (t: string) => void = () => {};
export const toast = (t: unknown) => push(t instanceof Error ? t.message : String(t));
export function ToastHost() {
  const [t, set] = useState<{ n: number; text: string } | null>(null);
  useEffect(() => { let timer: ReturnType<typeof setTimeout>; push = text => { set({ n: Date.now(), text }); clearTimeout(timer); timer = setTimeout(() => set(null), Math.max(3800, text.length * 65)); }; return () => clearTimeout(timer); }, []);
  return <div aria-live="polite">{t && <div key={t.n} className="toast">{t.text}</div>}</div>;
}
export function Modal({ open, onClose, title, children, width }: { open: boolean; onClose: () => void; title: string; children: ReactNode; width?: number }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={r} className="modal" style={{ "--w": `${width ?? 620}px` } as React.CSSProperties} aria-label={title} onClose={onClose} onClick={e => e.target === r.current && onClose()}>
    {open && <><div className="flex items-start justify-between gap-6 mb-5"><h2>{title}</h2><button type="button" className="lnk shrink-0" onClick={onClose}>Close</button></div>{children}</>}
  </dialog>;
}
export function Confirm({ ask, more, onClose }: { ask: { title: string; text: string; yes: string; /** For a step that takes nothing away. */ good?: boolean; run: () => Promise<unknown> } | null; more?: ReactNode; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return <Modal open={!!ask} onClose={onClose} title={ask?.title ?? ""} width={460}><p className="mb-6">{ask?.text}</p><div className="flex gap-4 flex-wrap"><button className={`btn ${ask?.good ? "" : "bad"}`} disabled={busy} onClick={async () => { setBusy(true); try { await ask!.run(); onClose(); } catch (e) { toast(e); } setBusy(false); }}>{ask?.yes}</button>{more}<button className="lnk" onClick={onClose}>{ask?.good ? "Not now" : "Keep it"}</button></div></Modal>;
}
export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) { return <div className="panel py-14 text-center grid justify-items-center gap-3"><h2>{title}</h2><p className="mid max-w-[46ch]">{text}</p><div className="flex gap-4 flex-wrap justify-center mt-3">{children}</div></div>; }
export function Problem({ error, retry }: { error: Error; retry: () => void }) { return <div className="panel grid gap-3 justify-items-start" role="alert"><h2>This did not load</h2><p>{error.message}</p><button className="btn" onClick={retry}>Try again</button></div>; }
export const Skeletons = ({ n = 8, h = 220 }: { n?: number; h?: number }) => <div className="grid-auto" aria-label="Loading" role="status">{Array.from({ length: n }, (_, i) => <div key={i} className="sk" style={{ height: h }} />)}</div>;
export function Garment({ item, className = "", large = false, sharp = false }: { item: Item; className?: string; large?: boolean; /** The full picture for big tiles on sharp screens. */ sharp?: boolean }) { return <span className={`tile ${className}`} style={imageOf(item) ? undefined : { boxShadow: `inset 0 -10px 0 ${item.colour}` }}>{imageOf(item) ? <img src={large ? imageOf(item) : thumbOf(item)} srcSet={sharp && imageOf(item) ? `${thumbOf(item)} 512w, ${imageOf(item)} 1200w` : undefined} sizes={sharp ? "(max-width: 700px) 46vw, 24vw" : undefined} alt="" draggable={false} loading="lazy" decoding="async" /> : <span className="text-sm text-center text-[var(--tile-ink)]">No picture</span>}</span>; }
export function Chips<T extends string>({ all, value, onChange, label, names }: { all: readonly T[]; value: T[]; onChange: (v: T[]) => void; label: string; names?: Record<string, string> }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{all.map(a => <button key={a} type="button" className="chip" aria-pressed={value.includes(a)} onClick={() => onChange(value.includes(a) ? value.filter(v => v !== a) : [...value, a])}>{names?.[a] ?? a}</button>)}</div>;
}
export function Pick<T extends string>({ all, value, onChange, label, names }: { all: readonly T[]; value: T; onChange: (v: T) => void; label: string; names?: Partial<Record<T, string>> }) {
  return <div role="group" aria-label={label} className="flex flex-wrap gap-2">{all.map(a => <button key={a} type="button" className="chip" aria-pressed={value === a} onClick={() => onChange(a)}>{names?.[a] ?? a}</button>)}</div>;
}
/** Ctrl or Cmd with Z and Y, wherever the focus is, except while typing or in a dialog. */
export function useUndoKeys(undo: () => void, redo: () => void) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (!(e.ctrlKey || e.metaKey) || (e.target as Element).closest?.("dialog,textarea,select,input:not([type=range]):not([type=checkbox])")) return; const c = e.key.toLowerCase(); if (c === "z" && !e.shiftKey) undo(); else if (c === "y" || c === "z") redo(); else return; e.preventDefault(); }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); });
}
/** Past and future states for undo and redo. */
export function useHistory<T>(first: T) {
  const [h, set] = useState<{ past: T[]; now: T; next: T[] }>({ past: [], now: first, next: [] });
  return {
    now: h.now, canUndo: h.past.length > 0, canRedo: h.next.length > 0,
    set: (v: T | ((o: T) => T), keep = true) => set(s => { const n = typeof v === "function" ? (v as (o: T) => T)(s.now) : v; return keep ? { past: [...s.past.slice(-60), s.now], now: n, next: [] } : { ...s, now: n }; }),
    /** Records the state from before a drag, once, so the whole drag is a single step. */
    mark: () => set(s => ({ past: [...s.past.slice(-60), s.now], now: s.now, next: [] })),
    undo: () => set(s => (s.past.length ? { past: s.past.slice(0, -1), now: s.past.at(-1)!, next: [s.now, ...s.next] } : s)),
    redo: () => set(s => (s.next.length ? { past: [...s.past, s.now], now: s.next[0], next: s.next.slice(1) } : s)),
    reset: (v: T) => set({ past: [], now: v, next: [] }),
  };
}
