"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { mutate } from "swr";
import { api, toBlob } from "@/lib/client";
import type { Item } from "@/lib/items";
import { applyMask, coloursOf, coverage, decode, findSubject, FULL, hasAlpha, prepare, trim, type Crop } from "@/lib/vision/cutout";
import { type WornPart, wornParts } from "@/lib/vision/person";
import { layFlat } from "@/lib/vision/lay";
import { ironFor, pressed } from "@/lib/vision/press";
import { around, suggest } from "@/lib/vision/classify";
import { family } from "@/lib/style/colour";
import { BrushTool, CropTool, fullMask } from "./cutout-editor";
import { blank, ItemForm, type Draft } from "./item-form";
import { readLink } from "@/lib/shop-link";
import { useUnsaved } from "@/lib/unsaved";
import { Compare, RedrawAsk, useRedraw, type Shot } from "./redraw";
import { askRedraw, finishRedraw, newSeed } from "@/lib/redraw";
import { Pick, toast } from "./ui";
type Piece = WornPart | "Everything";
type Job = { key: number; file: File; bmp?: ImageBitmap; turn: number; crop: Crop; src?: HTMLCanvasElement; mask?: HTMLCanvasElement; preview?: string; draft: Draft; touched: boolean; hint: string; state: "reading" | "cutting" | "ironing" | "ready" | "saving" | "saved" | "error"; error: string; /** Set when the clothes are being worn in the picture. */ worn?: Awaited<ReturnType<typeof wornParts>>; part?: Piece; /** Off when the person wants the worn piece shown as it was photographed. */ asWorn?: boolean; /** On when the person wants the creases kept. */ creased?: boolean; loading?: number; warn: string; /** Second guess for the type. */ other?: { category: Item["category"]; subcategory: string }; similar: string[]; /** Shop pictures are redrawn only when the person asks. */ shop?: boolean; /** The garment was cut out cleanly, so nothing else is in the picture. */ clean?: boolean; shot?: Shot; choice?: "mine" | "shop" };
let key = 0;
/** The finished cutout. A top photographed on a person is laid out straight, like a catalogue picture. */
const finish = (j: Pick<Job, "worn" | "part" | "asWorn" | "creased" | "draft">, src: HTMLCanvasElement, mask: HTMLCanvasElement) => { const cut = applyMask(src, mask); let flat: HTMLCanvasElement | null = null; if (j.worn && j.part === "Top" && !j.asWorn) try { flat = layFlat(cut, j.worn.pose); } catch { /* the cutout as photographed is still good */ } const out = trim(flat ?? cut); const how = j.creased ? null : ironFor(j.draft); return how ? pressed(out, how) : out; };
export function AddItems() {
  const [jobs, setJobs] = useState<Job[]>([]), [at, setAt] = useState<number | null>(null), [tool, setTool] = useState<"Result" | "Crop and turn" | "Clean up edges">("Result"), [over, setOver] = useState(false), live = useRef<Job[]>([]), chain = useRef(Promise.resolve());
  const sync = () => setJobs([...live.current]), put = (k: number, p: Partial<Job>) => { live.current = live.current.map(j => (j.key === k ? { ...j, ...p } : j)); sync(); }, get = (k: number) => live.current.find(j => j.key === k);
  const [plain, setPlain] = useState<Draft | null>(null), [busy, setBusy] = useState(false);
  const info = useRedraw(), allowed = useRef(false), shots = useRef(0); useEffect(() => { allowed.current = info.on && !!info.agreed; }, [info.on, info.agreed]);
  const can = (j: Job) => !!j.clean && !!j.src && !!j.draft.subcategory && j.draft.category !== "basics";
  /** Asks for the redrawn picture. A newer cutout or a second try makes an older answer worthless. */
  const draw = async (k: number) => {
    const j = get(k); if (!j || !can(j)) return; const n = ++shots.current, still = () => get(k)?.shot?.n === n; if (j.shot?.url) URL.revokeObjectURL(j.shot.url); put(k, { shot: { n, state: "drawing" }, choice: undefined });
    try { const mine = finish(j, j.src!, j.mask!), b = await askRedraw(mine, { category: j.draft.category, subcategory: j.draft.subcategory, colour: j.draft.colour }, newSeed()); if (!still()) return;
      // One cutout at a time, together with the pictures that still wait.
      const step = chain.current.then(async () => { if (!still()) return; const canvas = await finishRedraw(b, mine), url = URL.createObjectURL(await toBlob(canvas)); if (still()) put(k, { shot: { n, state: "ready", canvas, url } }); else URL.revokeObjectURL(url); }); chain.current = step.catch(() => {}); await step;
    } catch (e) { if (still()) put(k, { shot: { n, state: "failed", error: (e as Error).message } }); } mutate("redraw");
  };
  const choose = (k: number, choice: Job["choice"]) => { put(k, { choice }); const j = get(k)!; if (j.src && j.mask) void show(k, choice === "shop" ? j.shot!.canvas! : finish(j, j.src, j.mask)); };
  /** Back to the person's own cutout, after they changed it by hand. */
  const redo = (k: number) => { put(k, { shot: undefined, choice: undefined }); const j = get(k)!; void show(k, finish(j, j.src!, j.mask!)); };
  useUnsaved(jobs.some(j => j.state !== "saved" && j.state !== "error") || !!plain?.name);
  const savePlain = async () => { setBusy(true); try { const f = new FormData(); f.set("data", JSON.stringify(plain)); await api("items", "POST", f); toast(`${plain!.name} is in your wardrobe. You can add a picture on its page.`); setPlain(null); mutate("items"); } catch (e) { toast(e); } setBusy(false); };
  const show = (k: number, cut: HTMLCanvasElement) => { const o = get(k); if (o?.preview) URL.revokeObjectURL(o.preview); return toBlob(cut).then(b => put(k, { preview: URL.createObjectURL(b) })); };
  const cut = async (k: number, part?: Piece) => {
    const j = get(k); if (!j?.bmp) return; put(k, { state: "cutting", warn: "", loading: undefined, shot: undefined, choice: undefined, clean: false }); let clean = true;
    const src = prepare(j.bmp, j.turn, j.crop); let mask: HTMLCanvasElement, warn = "", worn: Job["worn"] = null;
    if (hasAlpha(src)) mask = fullMask(src);
    else try { mask = await findSubject(src, { gaps: true, onLoad: p => put(k, { loading: p < 1 ? p : undefined }) }); worn = await wornParts(src, mask).catch(() => null); if (worn) { const w: WornPart = worn.parts.Top ? "Top" : "Bottom"; part ??= worn.sure ? w : "Everything"; if (part !== "Everything") { part = worn.parts[part] ? part : w; mask = worn.parts[part]!; } warn = part === "Everything" ? (worn.sure ? "" : "If someone is wearing these clothes, choose the piece to keep.") : `These clothes are being worn, so the person was taken out and the ${part.toLowerCase()} was kept. Hands in front of it leave gaps. Choose Everything if that is wrong.`; } const c = coverage(applyMask(src, mask)); if (c < 0.03) { clean = false; mask = fullMask(src); warn = "No clear garment was found, so the whole photo is kept. Crop closer or paint the background out."; } else if (c > 0.93) { clean = false; warn = "The background may still be there. Use Clean up edges to paint it out."; } }
    catch { clean = false; mask = fullMask(src); warn = "Background removal could not start on this device. You can paint the background out by hand."; }
    const out = finish({ ...get(k)!, worn, part: worn ? part : undefined, creased: true }, src, mask); if (worn && part === "Everything") clean = false; put(k, { clean, src, mask, warn, worn, part: worn ? part : undefined });
    const cols = coloursOf(out), now = get(k); if (!now) return;
    if (!now.touched) { let s = null; try { s = await suggest(out, worn || hasAlpha(src) ? undefined : around(src, mask)); } catch { /* the form simply starts without a suggestion */ }
      const f = cols[0] ? family(cols[0]) : "", d = { ...get(k)!.draft, colour: cols[0] ?? "#888888", colours: cols.slice(1) };
      if (s) { d.category = s.category; d.subcategory = s.subcategory; }
      if (!d.name) d.name = `${f ? f.charAt(0).toUpperCase() + f.slice(1) : "New"} ${s ? s.subcategory.toLowerCase() : "piece"}`;
      if (get(k) && !get(k)!.touched) put(k, { other: s?.or, draft: d, hint: s ? "Suggested from the picture. Please check it." : "The picture gave no clear type. Please choose one." }); }
    // The kind of piece decides how it is ironed, so ironing comes after the suggestion. The person sees the finished picture only.
    put(k, { state: "ironing" }); await new Promise(r => setTimeout(r, 30)); const done = get(k); if (!done) return; await show(k, finish(done, src, mask)); put(k, { state: "ready" }); if (allowed.current && !done.shop) void draw(k);
  };
  const add = (files: Iterable<File>, known: Partial<Draft> = {}, shop = false) => {
    const list = [...files]; if (!list.length) return;
    for (const file of list.slice(0, 40)) { const j: Job = { key: ++key, file, turn: 0, crop: FULL, draft: blank(known), touched: false, hint: "", state: "reading", error: "", warn: "", similar: [], shop }; live.current = [...live.current, j]; setAt(a => a ?? j.key);
      // One picture at a time keeps slower devices responsive.
      chain.current = chain.current.then(async () => { if (!get(j.key)) return; try { put(j.key, { bmp: await decode(file) }); await cut(j.key); } catch (e) { put(j.key, { state: "error", error: (e as Error).message }); } }); }
    if (list.length > 40) toast("40 pictures were added. Add the rest after these are saved."); sync();
  };
  const [links, setLinks] = useState(""), [reading, setReading] = useState("");
  /** One shop link on each line. What cannot be read stays in the box. */
  const addLinks = async () => { const all = links.split(/\s+/).filter(Boolean).slice(0, 20), left: string[] = []; for (const [n, u] of all.entries()) { setReading(all.length > 1 ? `Opening page ${n + 1} of ${all.length}` : "Opening the shop page"); try { const r = await readLink(u); if (!r.file) throw new Error("That page has no picture to use."); add([r.file], { name: r.name.slice(0, 80), brand: r.brand, price: r.price }, true); } catch (e) { left.push(u); toast(e); } } setLinks(left.join("\n")); setReading(""); };
  const save = async (k: number) => {
    const j = get(k); if (!j?.src || !j.mask) return false; if (!j.draft.name.trim()) { setAt(k); toast("Give this piece a name first."); return false; }
    if (j.shot?.state === "ready" && !j.choice) { setAt(k); setTool("Result"); toast("Choose which picture to keep first."); return false; }
    put(k, { state: "saving", error: "" });
    try {
      const f = new FormData(); f.set("data", JSON.stringify(j.draft)); f.set("original", await toBlob(j.src, "image/jpeg", 0.9)); f.set("cutout", await toBlob(j.choice === "shop" && j.shot?.canvas ? j.shot.canvas : finish(j, j.src, j.mask)));
      const r = await api<{ item: Item; similar: { name: string }[] }>("items", "POST", f); put(k, { state: "saved", similar: r.similar.map(s => s.name) }); mutate("items"); return true;
    } catch (e) { put(k, { state: "ready", error: (e as Error).message }); return false; }
  };
  const saveAll = async () => { for (const j of live.current.filter(x => x.state === "ready")) if (!(await save(j.key))) return; toast("Everything is saved."); };
  const j = jobs.find(x => x.key === at), ready = jobs.filter(x => x.state === "ready").length, drop = (e: React.DragEvent) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); };
  return <div className="page" onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
    <div className="head"><h1>Add clothes</h1><div className="flex gap-5 items-center">{ready > 1 && <button className="btn" onClick={saveAll}>Save all {ready}</button>}<Link className="lnk" href="/wardrobe">Back to wardrobe</Link></div></div>
    <div className={`panel grid gap-4 justify-items-center text-center ${jobs.length ? "!py-5" : "py-16"}`} style={{ outline: over ? "3px dashed var(--accent)" : "1.5px dashed var(--mid)", outlineOffset: -8 }}>
      {!jobs.length && <><h2>Photograph one piece at a time</h2><p className="mid max-w-[54ch]">Lay it flat or hang it, in daylight, against a plain wall. Pictures are cut out on this device before anything is saved.</p></>}
      <div className="flex flex-wrap gap-3 justify-center"><label className="btn focus-within:outline-2 outline-[var(--accent)] outline-offset-4">Choose pictures<input className="sr-only" type="file" accept="image/*" multiple onChange={e => { add(e.target.files ?? []); e.target.value = ""; }} /></label><label className="btn line focus-within:outline-2 outline-[var(--accent)] outline-offset-4">Take a photo<input className="sr-only" type="file" accept="image/*" capture="environment" onChange={e => { add(e.target.files ?? []); e.target.value = ""; }} /></label></div>{!jobs.length && <p className="mid text-sm">Or drop pictures anywhere on this page.</p>}{!plain && <button className="lnk" onClick={() => setPlain(blank())}>Add a piece without a picture</button>}
      <form className="grid gap-3 w-full max-w-[640px] text-left border-t border-[var(--line)] pt-5 mt-2" onSubmit={e => { e.preventDefault(); addLinks(); }}><label className="field">Bought it online? Paste the shop links, one on each line<textarea rows={2} value={links} onChange={e => setLinks(e.target.value)} /></label><button className="btn line justify-self-start" disabled={!!reading || !links.trim()}>{reading || "Get them from the shop"}</button></form>
    </div>
    {plain && <form className="panel grid gap-6 mt-6" onSubmit={e => { e.preventDefault(); savePlain(); }}><h2>A piece without a picture</h2><p className="mid max-w-[60ch]">Outfits and trips use it like any other piece. Trying it on needs a picture, which you can add later.</p><ItemForm value={plain} onChange={setPlain} /><div className="flex gap-5 items-center"><button className="btn" disabled={busy}>Save piece</button><button type="button" className="lnk" onClick={() => setPlain(null)}>Discard</button></div></form>}
    {jobs.length > 0 && <div className="flex gap-3 overflow-x-auto py-5" role="group" aria-label="Pictures">{jobs.map(x => <button key={x.key} onClick={() => { setAt(x.key); setTool("Result"); }} aria-pressed={x.key === at} className="w-[104px] shrink-0 text-left text-[13px]"><span className="tile h-[112px]" style={{ outline: x.key === at ? "2.5px solid var(--accent)" : "none", outlineOffset: -2 }}>{x.preview ? <img src={x.preview} alt="" /> : <span className="sk absolute inset-0" />}</span><span className="block mt-1 truncate">{x.draft.name || x.file.name}</span><span className={x.state === "error" ? "err" : "mid"}>{{ reading: "Reading", cutting: "Cutting out", ironing: "Ironing", ready: "Ready to save", saving: "Saving", saved: "Saved", error: "Not usable" }[x.state]}</span></button>)}</div>}
    {j && <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] gap-8 items-start">
      <div className="panel lg:sticky lg:top-4 grid gap-4">{j.state === "error" ? <div className="grid gap-4 justify-items-start"><p className="err" role="alert">{j.error}</p><button className="btn line" onClick={() => { live.current = live.current.filter(x => x.key !== j.key); setAt(live.current[0]?.key ?? null); sync(); }}>Remove this file</button></div> : <>
        <Pick label="Picture tools" all={["Result", "Crop and turn", "Clean up edges"] as const} value={tool} onChange={setTool} />
        {tool === "Result" && <div className="tile h-[min(56dvh,520px)]">{j.preview && j.state !== "cutting" && j.state !== "ironing" ? <img src={j.preview} alt="Cutout" /> : <span className="grid gap-3 justify-items-center"><span className="sk w-40 h-52" /><span role="status">{j.loading != null ? `Getting the cutout tool, ${Math.round(j.loading * 100)}%. This happens once.` : j.state === "ironing" ? "Ironing out the creases" : "Cutting out the garment"}</span></span>}</div>}
        {tool === "Crop and turn" && j.bmp && <><CropTool bmp={j.bmp} turn={j.turn} crop={j.crop} onChange={(turn, crop) => put(j.key, { turn, crop })} /><button className="btn justify-self-center" disabled={j.state !== "ready"} onClick={() => { setTool("Result"); cut(j.key).catch(toast); }}>Apply and cut out again</button></>}
        {tool === "Clean up edges" && j.src && j.mask && <BrushTool key={j.key} src={j.src} mask={j.mask} onDone={() => { put(j.key, { clean: true }); redo(j.key); }} />}
        {j.warn && <p role="status">{j.warn}</p>}{j.worn && j.state === "ready" && <Pick label="Which piece" all={([...(j.worn.parts.Top ? ["Top"] : []), ...(j.worn.parts.Bottom ? ["Bottom"] : []), "Everything"] as Piece[])} value={j.part ?? "Everything"} onChange={p => cut(j.key, p)} />}{j.worn && j.part === "Top" && j.state === "ready" && <Pick label="How to show it" all={["straight", "worn"] as const} value={j.asWorn ? "worn" : "straight"} names={{ straight: "Laid out straight", worn: "As photographed" }} onChange={v => { put(j.key, { asWorn: v === "worn" }); redo(j.key); }} />}{j.state === "ready" && j.shot && !j.choice && <Compare mine={j.preview} shot={j.shot} onUse={() => choose(j.key, "shop")} onAgain={() => draw(j.key)} onKeep={() => choose(j.key, "mine")} />}{j.state === "ready" && j.choice && j.shot?.state === "ready" && <p role="status">{j.choice === "shop" ? "The redrawn picture is used." : "Your own photo is used."} <button type="button" className="lnk" onClick={() => choose(j.key, undefined)}>Compare again</button></p>}{j.state === "ready" && info.on && info.agreed === null && can(j) && <RedrawAsk onAnswer={yes => { if (yes) { allowed.current = true; for (const x of live.current.filter(x => x.state === "ready" && !x.shop && !x.shot)) void draw(x.key); } }} />}{j.state === "ready" && info.on && info.agreed && can(j) && (!j.shot || j.shot.state !== "ready" && !!j.choice) && <button type="button" className="btn line justify-self-start" onClick={() => draw(j.key)}>Make a shop picture</button>}{j.state === "ready" && j.src && j.mask && !(j.choice === "shop") && ironFor(j.draft) && <label className="chk"><input type="checkbox" checked={!j.creased} onChange={e => { put(j.key, { creased: !e.target.checked }); const n = get(j.key)!; show(j.key, finish(n, n.src!, n.mask!)); }} />Smooth out creases</label>}</>}</div>
      {j.state === "saved" ? <div className="panel grid gap-4 justify-items-start" role="status"><h2>{j.draft.name} is in your wardrobe</h2>{j.similar.length > 0 && <p>It looks very similar to {j.similar.join(", ")}. If it is the same piece, delete one of them.</p>}<div className="flex gap-4 flex-wrap">{jobs.some(x => x.state === "ready") && <button className="btn" onClick={() => setAt(jobs.find(x => x.state === "ready")!.key)}>Next picture</button>}<Link className="btn line" href="/wardrobe">See wardrobe</Link></div></div> :
        j.state !== "error" && <form className="grid gap-6" onSubmit={async e => { e.preventDefault(); if (await save(j.key)) { const n = live.current.find(x => x.state === "ready"); if (n) setAt(n.key); } }}>{j.other && !j.touched && <button type="button" className="btn line justify-self-start" onClick={() => put(j.key, { touched: true, other: undefined, draft: { ...j.draft, ...j.other!, name: j.draft.name.replace(new RegExp(`${j.draft.subcategory}$`, "i"), j.other!.subcategory.toLowerCase()) } })}>Not a {j.draft.subcategory.toLowerCase()}? Make it a {j.other.subcategory.toLowerCase()}</button>}<ItemForm value={j.draft} suggested={j.hint} onChange={draft => { const was = JSON.stringify(ironFor(j.draft)); put(j.key, { draft, touched: true }); if (j.state === "ready" && j.choice !== "shop" && j.src && j.mask && JSON.stringify(ironFor(draft)) !== was) void show(j.key, finish(get(j.key)!, j.src, j.mask)); }} />{j.error && <p className="err" role="alert">{j.error}</p>}<div className="flex gap-5 items-center"><button className="btn" disabled={j.state !== "ready"}>{j.state === "saving" ? "Saving" : "Save piece"}</button><button type="button" className="lnk" onClick={() => { live.current = live.current.filter(x => x.key !== j.key); setAt(live.current.find(x => x.state !== "saved")?.key ?? null); sync(); }}>Discard</button></div></form>}
    </div>}
  </div>;
}
