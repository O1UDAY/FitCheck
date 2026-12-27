"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { mutate as globalMutate } from "swr";
import { api, canvas, loadImage, toBlob, useApi } from "@/lib/client";
import type { Item } from "@/lib/items";
import { decode, FULL, prepare, type Crop } from "@/lib/picture";
import { bounds, cutOut, fullMask, type Mask } from "@/lib/studio/cut";
import { useUnsaved } from "@/lib/unsaved";
import { CropTool } from "../crop-tool";
import { Modal, Pick, Problem, Skeletons, toast } from "../ui";
import { Cutting } from "./cutting";
type Side = "front" | "back";
/** What is being cut: the picture, what is kept of it, and, when it came from a photo, how that was turned and cropped. */
type Work = { src: HTMLCanvasElement; mask: Mask; bmp: ImageBitmap | null; turn: number; crop: Crop; isNew: Blob | null };
const alphaMask = (c: HTMLCanvasElement, w: number, h: number, box: number[]) => { const m = canvas(w, h), g = m.getContext("2d", { willReadFrequently: true })!; g.drawImage(c, box[0] * w, box[1] * h, box[2] * w, box[3] * h); g.globalCompositeOperation = "source-in"; g.fillStyle = "#000"; g.fillRect(0, 0, w, h); return m; };
const bitmap = async (file: string) => createImageBitmap(await loadImage(`/api/files/${file}`)), WHOLE = [0, 0, 1, 1];
async function open(item: Item, side: Side, fresh = false): Promise<Work | null> {
  const cut = side === "front" ? item.cutout_file : item.back_file, photo = side === "front" ? item.original_file : item.back_photo, how = side === "front" && !fresh && photo ? item.studio?.cut : null;
  if (photo && (fresh || how || !cut)) { const bmp = await bitmap(photo), turn = how?.turn ?? 0, crop = how?.crop ?? FULL, src = prepare(bmp, turn, crop); return { bmp, turn, crop, src, isNew: null, mask: how && cut ? alphaMask(prepare(await bitmap(cut), 0, FULL), src.width, src.height, how.box) : fullMask(src.width, src.height) }; }
  if (!cut) return null; const src = prepare(await bitmap(cut), 0, FULL); return { bmp: null, turn: 0, crop: FULL, src, isNew: null, mask: alphaMask(src, src.width, src.height, WHOLE) };
}
/** The finished cutout without its empty edges, and which part of the picture it is. */
function finish(w: Work): { pic: HTMLCanvasElement; box: [number, number, number, number] } | null { const c = cutOut(w.src, w.mask), b = bounds(c); if (!b || b.w < 20 || b.h < 20) return null; const pad = Math.max(b.w, b.h) * 0.02, x = Math.max(0, Math.floor(b.x - pad)), y = Math.max(0, Math.floor(b.y - pad)), W = Math.min(c.width, Math.ceil(b.x + b.w + pad)) - x, H = Math.min(c.height, Math.ceil(b.y + b.h + pad)) - y, pic = canvas(W, H); pic.getContext("2d", { willReadFrequently: true })!.drawImage(c, -x, -y); return { pic, box: [x / c.width, y / c.height, W / c.width, H / c.height] }; }
/** Cuts one piece out by hand, front and back. It can be opened again later. */
export function PreparePage({ id }: { id: string }) {
  const router = useRouter(), { data, error, mutate } = useApi<{ item: Item }>(`items/${id}`);
  return <div className="page !pt-5">{error ? <Problem error={error} retry={() => mutate()} /> : !data ? <Skeletons n={2} h={420} /> : <Editor key={id} item={data.item} onClose={() => router.push(`/wardrobe/${id}`)} onItem={i => { mutate({ item: i }, false); globalMutate("items"); }} />}</div>;
}
function Editor({ item, onClose, onItem }: { item: Item; onClose: () => void; onItem: (i: Item) => void }) {
  const [side, setSide] = useState<Side>("front"), [work, setWork] = useState<Work | null>(null), [state, setState] = useState<"loading" | "none" | "ok" | string>("loading"), [cutN, setCutN] = useState(0), [cropping, setCropping] = useState<{ turn: number; crop: Crop } | null>(null), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false);
  const load = useCallback(async (sd: Side, fresh = false) => { setState("loading"); try { const w = await open(item, sd, fresh); setWork(w); setState(w ? "ok" : "none"); setCutN(0); return w; } catch { setState("The picture could not be opened. Check the connection and try again."); return null; } }, [item]);
  // Only when it opens: after saving, the piece changes but the work on screen stays.
  const once = useRef(false); useEffect(() => { if (once.current) return; once.current = true; void load("front"); }, [load]);
  useUnsaved(dirty);
  const pic = async (f: File | undefined) => { if (!f) return; setState("loading"); try { const bmp = await decode(f), src = prepare(bmp, 0, FULL); setWork({ bmp, src, mask: fullMask(src.width, src.height), turn: 0, crop: FULL, isNew: f }); setCutN(1); setDirty(true); setState("ok"); } catch (e) { toast(e); setState(work ? "ok" : "none"); } };
  const turnTo = (turn: number, crop: Crop) => { const src = prepare(work!.bmp!, turn, crop); setWork({ ...work!, src, turn, crop, mask: fullMask(src.width, src.height) }); setCutN(n => n + 1); setDirty(true); setCropping(null); };
  const save = async () => {
    if (!work) return; const out = finish(work); if (!out) return toast("Nothing is left of the garment. Bring part of it back first."); setBusy(true);
    try {
      const f = new FormData(); f.set("side", side); if (cutN || side === "back") f.set("cutout", await toBlob(out.pic, "image/png")); if (work.isNew) f.set("photo", work.isNew);
      // Older pieces carry points from an earlier version. They are kept as they are.
      if (side === "front") f.set("data", JSON.stringify({ from: item.studio?.from ?? {}, single: item.studio?.single ?? false, cut: work.bmp ? { turn: work.turn, crop: work.crop, box: out.box } : null }));
      const { item: now } = await api<{ item: Item }>(`studio/${item.id}`, "POST", f);
      onItem(now); if (side === "front" && !work.bmp && cutN) setWork(await open(now, "front")); else setWork({ ...work, isNew: null }); setCutN(0); setDirty(false); toast(side === "back" ? "The back is saved." : "Saved. Your photo is unchanged."); return true;
    } catch (e) { toast(e); return false; } finally { setBusy(false); }
  };
  const input = (label: string, cls: string) => <label className={`${cls} cursor-pointer focus-within:outline-2 outline-[var(--accent)] outline-offset-4`}>{label}<input type="file" accept="image/*" className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void pic(f); }} /></label>;
  return <div className="grid gap-5" data-testid="prepare" data-state={state === "loading" ? "loading" : "ready"}>
    <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><div><h1 className="!text-[calc(34px*var(--scale))]">Cut out {item.name}</h1><p className="mid mt-1">For when the automatic cutout is not clean. You do this by hand, and your photo is never changed.</p></div><div className="flex flex-wrap gap-x-5 gap-y-2 items-center"><button type="button" className="lnk" onClick={() => (!dirty || confirm("Close without saving?")) && onClose()}>Close</button><button type="button" className="btn" disabled={busy || !work || state !== "ok"} onClick={async () => { if (await save() && side === "front") onClose(); }}>{busy ? "Saving" : side === "back" ? "Save the back" : "Save cutout"}</button></div></div>
    <div className="flex flex-wrap gap-x-8 gap-y-3 items-center"><Pick label="Side" all={["front", "back"] as const} value={side} names={{ front: "Front", back: "Back" }} onChange={v => { if (v === side || (cutN > 0 && !confirm("The cutout has changes that are not saved. Leave them?"))) return; setSide(v); void load(v); }} />{side === "back" && <p className="mid">The back is kept with the piece. In the outfit builder you can show it instead of the front.</p>}</div>
    {state === "loading" ? <div className="sk h-[60dvh]" role="status" aria-label="Loading" /> : state === "none" ? <div className="panel py-14 text-center grid justify-items-center gap-3"><h2>{side === "back" ? "No photo of the back yet" : "This piece has no picture yet"}</h2><p className="mid max-w-[48ch]">Lay it flat or hang it, facing straight to the camera, in soft daylight on a plain background of another colour.</p>{input("Choose a photo", "btn")}</div> : state !== "ok" || !work ? <div className="panel grid gap-3 justify-items-start" role="alert"><p>{state}</p><button type="button" className="btn" onClick={() => load(side)}>Try again</button></div> :
      <><Cutting key={`${side}${work.src.width}${work.turn}${work.crop.x}${work.crop.w}${work.isNew ? 1 : 0}${work.bmp ? 1 : 0}`} src={work.src} mask={work.mask} onChange={() => { setCutN(n => n + 1); setDirty(true); }} /><div className="flex flex-wrap gap-x-6">{work.bmp && <button type="button" className="lnk" onClick={() => setCropping({ turn: work.turn, crop: work.crop })}>Crop and turn</button>}{input("Use another photo", "lnk")}{!work.bmp && item.original_file && side === "front" && <button type="button" className="lnk" onClick={() => { void load("front", true).then(w => { if (w) { setCutN(1); setDirty(true); } }); }}>Cut it from your photo again</button>}</div></>}
    <Modal open={!!cropping} onClose={() => setCropping(null)} title="Crop and turn" width={820}>{cropping && work?.bmp && <div className="grid gap-5 justify-items-center"><CropTool bmp={work.bmp} {...cropping} onChange={(turn, crop) => setCropping({ turn, crop })} /><p className="mid">Using this starts the cutout again.</p><button type="button" className="btn" onClick={() => turnTo(cropping.turn, cropping.crop)}>Use this</button></div>}</Modal></div>;
}
