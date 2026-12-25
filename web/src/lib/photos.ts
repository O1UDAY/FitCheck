"use client";
import { useEffect, useSyncExternalStore } from "react";
import { mutate } from "swr";
import { api, ApiError, canvas, loadImage, toBlob, useApi } from "./client";
import { imageOf, slotOf, topOf, type Item } from "./items";
import { lookKey, lookOf } from "./looks";
/** The photo maker is a program on the owner's own computer. Nothing is sent to another company. */
const MAKER = "http://127.0.0.1:7861", ON = "photo-maker";
type State = { on: boolean; busy: string; error: string };
let state: State = { on: false, busy: "", error: "" }, queue: Promise<unknown> = Promise.resolve();
const subs = new Set<() => void>(), waiting = new Set<string>(), failed = new Set<string>(), set = (s: Partial<State>) => { state = { ...state, ...s }; subs.forEach(f => f()); };
if (typeof window !== "undefined") try { state = { ...state, on: localStorage.getItem(ON) === "1" }; } catch { /* private windows may refuse */ }
const NONE: State = { on: false, busy: "", error: "" };
export const useMaker = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, () => state, () => NONE);
/** Only asks this computer after the owner turned it on, so a friend never sees a question from the browser about it. */
export async function turnOn(on: boolean) {
  if (on) { const r = await fetch(`${MAKER}/ready`, { signal: AbortSignal.timeout(20_000), credentials: "omit" }).catch(() => null); if (!r?.ok) throw new Error("The photo maker is not running on this computer. Start it, then try again."); }
  try { localStorage.setItem(ON, on ? "1" : "0"); } catch { /* lasts for this visit */ } failed.clear(); set({ on, error: "" });
}
/** The piece on white, the way shops photograph clothes. */
async function onWhite(i: Item) { const im = await loadImage(imageOf(i)), k = Math.min(1, 1100 / Math.max(im.width, im.height)), p = 0.06, c = canvas(im.width * k * (1 + 2 * p), im.height * k * (1 + 2 * p)), x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, im.width * k * p, im.height * k * p, im.width * k, im.height * k); return toBlob(c, "image/jpeg", 0.95); }
/** Sends one job to the photo maker. The picture never leaves this computer on the way. */
async function dress(look: { top?: Item; bottom?: Item; shoes?: Item }, person?: Blob) {
  const f = new FormData(); if (look.top) f.set("top", await onWhite(look.top)); if (look.bottom) f.set("bottom", await onWhite(look.bottom)); if (look.shoes) f.set("shoes", look.shoes.colour); if (person) f.set("person", person);
  const r = await fetch(`${MAKER}/dress`, { method: "POST", body: f, credentials: "omit" }).catch(() => null);
  if (!r) throw new Error("The photo maker on this computer stopped answering. Start it again to get more photos.");
  if (!r.ok) throw new Error((await r.json().catch(() => null))?.error || "The photo maker could not make this photo."); return r.blob();
}
/** The owner's own photo in these clothes. It waits its turn behind other photos. */
export function dressMe(photo: { id: string; file_id: string }, items: Item[]) {
  const by = (s: string) => items.find(i => slotOf(i) === s && imageOf(i)), look = { top: by("outer") ?? by("mid") ?? topOf(items.filter(i => imageOf(i))), bottom: by("bottom"), shoes: by("shoes") };
  if (!look.top && !look.bottom) return Promise.reject(new Error("Put on a top or a bottom that has a picture first."));
  const run = queue.then(async () => { const p = await fetch(`/api/files/${photo.file_id}`); if (!p.ok) throw new Error("Your photo could not be opened."); const pic = await dress(look, await p.blob()), f = new FormData(); f.set("picture", pic, "me.webp"); f.set("photo_id", photo.id); f.set("items", items.map(i => i.id).join()); return api<{ job: { id: string; status: "done"; error: null; photo_id: string; item_ids: string[]; result_file: string; created_at: string } }>("tryon/own", "POST", f); });
  queue = run.catch(() => {}); return run;
}
async function make(items: Item[], key: string) {
  const look = lookOf(items)!; set({ busy: key, error: "" });
  try {
    const pic = await dress(look);
    const up = new FormData(); up.set("photo", pic, "look.webp"); up.set("items", look.on.map(i => i.id).join()); await api("looks", "POST", up); await mutate("looks");
  } catch (e) { failed.add(key); set({ error: e instanceof ApiError || e instanceof Error ? e.message : "The photo could not be made." }); } finally { waiting.delete(key); set({ busy: "" }); }
}
/** The photo of an outfit, if there is one. With `ask`, a missing one is made by this computer, one at a time. */
export function useLook(items: Item[], ask = false) {
  const got = useApi<{ looks: { key: string; file: string }[] }>("looks"), looks = got.data?.looks, m = useMaker(), look = lookOf(items), key = look ? lookKey(look.on) : "", file = looks?.find(l => l.key === key)?.file, want = ask && m.on && !!key && !!looks && !file;
  useEffect(() => { if (!want || waiting.has(key) || failed.has(key)) return;
    // A short wait, so paging quickly through outfits does not line up a photo for each of them.
    const t = setTimeout(() => { if (waiting.has(key)) return; waiting.add(key); set({}); queue = queue.then(() => make(items, key)); }, 1500); return () => clearTimeout(t); /* the key stands for the pieces */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want, key]);
  return { loading: !!key && !got.data && !got.error, src: file ? `/api/files/${file}` : "", making: want && !failed.has(key), error: want && failed.has(key) ? m.error : "" };
}
