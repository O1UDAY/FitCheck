"use client";
import { useSyncExternalStore } from "react";
/** Chrome and Edge hand over this event when the site can be installed. iPhones have no such thing: there people use the Share menu. */
type Ask = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
export type Phone = "iphone" | "android" | "other";
type State = { app: boolean; phone: Phone; ask: Ask | null; saved: boolean; offer: boolean };
const START: State = { app: false, phone: "other", ask: null, saved: false, offer: false };
let state = START, ready = false; const subs = new Set<() => void>(), set = (s: Partial<State>) => { state = { ...state, ...s }; subs.forEach(f => f()); };
export const phoneOf = (ua: string, touch: number): Phone => (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1) ? "iphone" : /Android/.test(ua) ? "android" : "other");
/** Runs once per visit, in the browser. */
export function startApp() {
  if (ready) return; ready = true;
  let offer = true; try { offer = !localStorage.getItem("no-install"); } catch {}
  set({ offer, app: matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true, phone: phoneOf(navigator.userAgent, navigator.maxTouchPoints), saved: !navigator.onLine });
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); set({ ask: e as Ask }); });
  addEventListener("appinstalled", () => set({ ask: null, app: true }));
  addEventListener("offline", () => set({ saved: true })); addEventListener("online", () => set({ saved: false }));
  if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
}
export const stopOffer = () => { set({ offer: false }); try { localStorage.setItem("no-install", "1"); } catch {} };
/** Called with every answer, so the notice goes away as soon as the server is back. */
export const sawAnswer = (r: Response) => { const saved = r.headers.has("X-Saved-Copy"); if (saved !== state.saved) set({ saved }); };
export async function install() { const a = state.ask; if (!a) return false; set({ ask: null }); await a.prompt(); return (await a.userChoice).outcome === "accepted"; }
export const useAppState = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state, () => START);
