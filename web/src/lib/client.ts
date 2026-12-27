"use client";
import useSWR from "swr";
import { backOf } from "./look";
import { phoneOf, sawAnswer } from "./install";
export class ApiError extends Error { constructor(message: string, public status: number, public data: Record<string, unknown> = {}) { super(message); } }
export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  let r: Response;
  try { r = await fetch("/api/" + path, { method, headers: body && !form ? { "Content-Type": "application/json" } : undefined, body: form ? body : body ? JSON.stringify(body) : undefined }); }
  catch { throw new ApiError("No connection. Check the network and try again. Nothing was lost.", 0); }
  sawAnswer(r); const j = await r.json().catch(() => ({}));
  if (r.status === 401 && !path.startsWith("auth/")) location.href = "/login";
  if (!r.ok) throw new ApiError(j.error || "That did not work. Try again.", r.status, j);
  return j as T;
}
/** Asks the server for something that needs a forecast. When the server cannot load one, this browser fetches it from the weather service and sends it along. */
export async function withForecast<T = unknown>(path: string, body: object = {}): Promise<T> {
  const post = (extra: object) => api<T>(path, "POST", { ...body, ...extra });
  try { return await post({ canFetch: true }); }
  catch (e) {
    if (!(e instanceof ApiError) || e.status !== 424) throw e;
    const got = await Promise.all((e.data.ask as { key: string; url: string }[]).map(async a => {
      try { const r = await fetch(a.url, { signal: AbortSignal.timeout(12_000), credentials: "omit", referrerPolicy: "no-referrer" }); if (!r.ok) return [a.key, null]; const { elevation, daily, hourly } = await r.json(); return [a.key, daily && hourly ? { elevation, daily, hourly } : null]; } catch { return [a.key, null]; }
    }));
    return post({ forecasts: Object.fromEntries(got) });
  }
}
export const planTrip = <T = unknown>(id: string, body: object = {}) => withForecast<T>(`trips/${id}/plan`, body);
/** The date where the visitor is, which can differ from the date on the server. */
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const useApi = <T,>(path: string | null) => useSWR<T, ApiError>(path, (p: string) => api<T>(p), { revalidateOnFocus: false });
export const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("That picture could not be loaded.")); i.src = src; });
export const toBlob = (c: HTMLCanvasElement, type = "image/webp", q = 0.92) => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("The picture could not be saved."))), type, q));
/** iPhones save files through the Share menu. A plain download is lost inside an installed app there. */
export const viaShare = () => phoneOf(navigator.userAgent, navigator.maxTouchPoints) === "iphone" && !!navigator.canShare;
export async function download(b: Blob, name: string) {
  if (viaShare()) { const files = [new File([b], name, { type: b.type })]; if (navigator.canShare({ files })) try { return await navigator.share({ files }); } catch (e) { if ((e as Error).name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
export const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
/** Starts a drag that works the same with a mouse, a finger or a pen. A short press without movement counts as a tap. */
export function startDrag(e: React.PointerEvent, o: { ghost?: string; axis?: "x" | "y"; move?: (x: number, y: number) => void; drop: (x: number, y: number) => void; tap?: () => void }) {
  if (e.button) return;
  const sx = e.clientX, sy = e.clientY, touch = e.pointerType === "touch"; let g: HTMLImageElement | null = null, on = false;
  const stop = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", off); removeEventListener("touchmove", block); g?.remove(); document.documentElement.classList.remove("dragging"); };
  const block = (ev: TouchEvent) => { if (on) ev.preventDefault(); };
  const mv = (ev: PointerEvent) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!on) {
      if (Math.hypot(dx, dy) < 8) return;
      // On touch, movement along the scrolling direction of the list stays a scroll.
      if (touch && o.axis && Math.abs(o.axis === "x" ? dx : dy) > Math.abs(o.axis === "x" ? dy : dx)) return stop();
      on = true; document.documentElement.classList.add("dragging");
      if (o.ghost) { g = new Image(); g.src = o.ghost; g.alt = ""; g.style.cssText = "position:fixed;left:0;top:0;height:170px;z-index:999;pointer-events:none;filter:drop-shadow(0 16px 18px rgba(0,0,0,.35))"; document.body.append(g); }
    }
    if (g) g.style.transform = `translate(${ev.clientX}px,${ev.clientY}px) translate(-50%,-50%)`;
    o.move?.(ev.clientX, ev.clientY);
  };
  const up = (ev: PointerEvent) => { stop(); if (on) o.drop(ev.clientX, ev.clientY); else o.tap?.(); };
  const off = () => stop();
  addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", off); addEventListener("touchmove", block, { passive: false });
}
export const within = (el: Element | null, x: number, y: number) => { const r = el?.getBoundingClientRect(); return !!r && x > r.left && x < r.right && y > r.top && y < r.bottom; };
export const nice = (d: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => new Date(d + (d.length === 10 ? "T12:00" : "")).toLocaleDateString("en-GB", o);
export const setTheme = (t: string) => { document.documentElement.dataset.theme = t; document.querySelector("meta[name=theme-color]")?.setAttribute("content", backOf(t)); };
