"use client";
import { canvas, toBlob } from "./client";
import { applyMask, coverage, findSubject, trim } from "./vision/cutout";
import { mainColour, matchColour } from "./vision/match";
import { trimEdge } from "./vision/press";
export type Kind = { category: string; subcategory: string; colour: string };
export type RedrawInfo = { on: boolean; agreed: boolean | null; left: number };
const pixels = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
/** Sends only the cut out garment, on a plain background. A pale piece goes on grey so its edge can be found again. */
export async function askRedraw(cut: HTMLCanvasElement, kind: Kind, seed: number): Promise<Blob> {
  const N = 504, k = Math.min(1, (N * 0.9) / Math.max(cut.width, cut.height)), w = cut.width * k, h = cut.height * k, dark = (mainColour(pixels(cut).data)?.[0] ?? 0) > 0.8;
  const c = canvas(N, N), g = c.getContext("2d")!; g.fillStyle = dark ? "#85888c" : "#fff"; g.fillRect(0, 0, N, N); g.imageSmoothingQuality = "high"; g.drawImage(cut, (N - w) / 2, (N - h) / 2, w, h);
  const f = new FormData(); f.set("picture", await toBlob(c, "image/jpeg", 0.95)); f.set("data", JSON.stringify({ category: kind.category, subcategory: kind.subcategory, colour: kind.colour, dark, seed }));
  let r: Response; try { r = await fetch("/api/redraw", { method: "POST", body: f }); } catch { throw new Error("No connection. Your own cutout can still be used."); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "This picture could not be redrawn."); return r.blob();
}
/** Cuts the redrawn garment out and gives it the colour of the real one. */
export async function finishRedraw(b: Blob, cut: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(b), src = canvas(bmp.width, bmp.height); src.getContext("2d")!.drawImage(bmp, 0, 0); bmp.close();
  const c = applyMask(src, await findSubject(src, { gaps: true })), part = coverage(c); if (part < 0.04 || part > 0.93) throw new Error("The redrawn piece could not be cut out. Try again, or keep your photo.");
  const im = pixels(c); trimEdge(matchColour(im.data, pixels(cut).data), c.width, c.height); c.getContext("2d")!.putImageData(im, 0, 0); return trim(c);
}
export const newSeed = () => Math.floor(Math.random() * 1e9);
