"use client";
import { canvas, loadImage } from "../client";
import { imageOf, slotOf, type Cloth as Saved, type Item, type Slot } from "../items";
import { bounds } from "./cut";
import { compose, DEFAULTS, empty, layer, shape, type Cloth, type Layers, type Person, type Place } from "./draw";
import { MAN, MAN_POINTS, MAN_SHAPES as M } from "./man";
import { fromOutline, type Shape } from "./outline";
import { guessPoints, kindOf, place, type P, type Points } from "./points";
/** Loads people, clothes and saved placements, and draws outfits. No step here recognises anything: all points were set by a person. */
export type Tracing = { points: Points; arms: P[][]; head: P[][] };
export type StudioPhoto = { id: string; file_id: string; width: number; height: number; studio: Tracing | null };
export type Saves = { item_id: string; person: string; data: Place }[];
export const MAN_ID = "man";
const ORDER: Slot[] = ["shoes", "bottom", "base", "shirt", "waist", "mid", "outer", "neck", "jewellery", "wrist", "gloves", "hand", "eyes", "head", "umbrella", "basic"];
/** From the inside out. Trousers come after shoes, so the hem falls over them. */
export const inOrder = (l: Item[]) => [...l].sort((a, b) => ORDER.indexOf(slotOf(a)) - ORDER.indexOf(slotOf(b)));
export const canWear = (i: Item) => i.category !== "basics" && !!imageOf(i);
export const isReady = (i: Item) => canWear(i) && !!i.studio;
export const scaled = (p: Points, w: number, h: number): Points => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [v[0] * w, v[1] * h] as P]));
const polys = (l: P[][], w: number, h: number) => l.map(p => p.map(([x, y]) => [x * w, y * h] as P));
const copy = (c: CanvasImageSource, w: number, h: number) => { const o = canvas(w, h), g = o.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, o.width, o.height); return o; };
function smaller(p: Person, k: number): Person { const w = Math.round(p.w * k), h = Math.round(p.h * k), f = (c: HTMLCanvasElement | null | undefined) => (c ? copy(c, w, h) : null); return { w, h, photo: f(p.photo)!, points: scaled(p.points, w / p.w, h / p.h), arms: f(p.arms), head: f(p.head), body: f(p.body), clear: p.clear && { shoes: f(p.clear.shoes) ?? undefined, top: f(p.clear.top) ?? undefined } }; }
const kept = <T,>(max: number) => { const m = new Map<string, Promise<T>>(); return (key: string, make: () => Promise<T>) => { let v = m.get(key); if (v) m.delete(key); else { v = make(); v.catch(() => m.delete(key)); } m.set(key, v); if (m.size > max) m.delete(m.keys().next().value!); return v; }; };
const people = kept<Person>(4), pics = kept<HTMLCanvasElement>(16), layers = kept<Layers>(10);
/** The studio photograph. `small` is for previews. */
export const loadMan = (small = false): Promise<Person> => people(small ? "man-small" : "man", async () => {
  if (small) return smaller(await loadMan(), 0.6); const im = await loadImage(MAN.src), { w, h } = MAN, photo = copy(im, w, h);
  return { w, h, photo, points: MAN_POINTS, arms: shape(w, h, M.arms, M.gaps, 1, 1.5), head: shape(w, h, [M.head]), body: shape(w, h, [M.head, M.shirt, ...M.arms, ...M.legs, ...M.shoes], M.gaps), clear: { shoes: empty(photo, M.shoes), top: empty(photo, M.flare, 1) } };
});
/** Where the points of a photo start before you drag them: the stance of someone standing straight in the middle. */
export function startPoints(w: number, h: number): Points { const k = (h * 0.92) / (MAN_POINTS.toeR[1] - MAN_POINTS.crown[1]), x0 = w / 2 - MAN_POINTS.crotch[0] * k, y0 = h * 0.04 - MAN_POINTS.crown[1] * k; return Object.fromEntries(Object.entries(MAN_POINTS).map(([n, p]) => [n, [Math.min(0.99, Math.max(0.01, (p[0] * k + x0) / w)), Math.min(0.99, Math.max(0.01, (p[1] * k + y0) / h))] as P])); }
/** Rough body from the points, only used to know where shadows may fall. */
function bodyOf(w: number, h: number, p: Points) { const c = canvas(w, h), g = c.getContext("2d")!, sw = Math.hypot(p.shR[0] - p.shL[0], p.shR[1] - p.shL[1]), line = (r: number, ...l: P[]) => { g.lineWidth = sw * r; g.lineCap = g.lineJoin = "round"; g.beginPath(); l.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); }; g.beginPath(); for (const n of ["shL", "shR", "waistR", "waistL"]) g.lineTo(...p[n]); g.closePath(); g.fill(); line(0.4, [(p.shL[0] + p.shR[0]) / 2, p.shL[1]], p.crotch); for (const s of ["L", "R"]) { line(0.2, p["sh" + s], p["el" + s], p["wr" + s]); line(0.34, [(p["waist" + s][0] + p.crotch[0]) / 2, p.crotch[1]], p["kn" + s], p["an" + s]); } return c; }
export function personFrom(photo: HTMLCanvasElement, t: Tracing): Person { const { width: w, height: h } = photo, points = scaled(t.points, w, h), some = (l: P[][], inset = 0) => (l.length ? shape(w, h, polys(l, w, h), [], 1, inset) : null); return { w, h, photo, points, arms: some(t.arms, 1), head: some(t.head), body: bodyOf(w, h, points) }; }
export const loadPhotoCanvas = (p: StudioPhoto) => pics("photo-" + p.file_id, async () => { const im = await loadImage(`/api/files/${p.file_id}`), k = Math.min(1, 1500 / Math.max(im.naturalWidth, im.naturalHeight)); return copy(im, im.naturalWidth * k, im.naturalHeight * k); });
export const loadPhoto = (p: StudioPhoto): Promise<Person> => people(`${p.id}-${JSON.stringify(p.studio)}`, async () => personFrom(await loadPhotoCanvas(p), p.studio!));
export const pictureOf = (url: string) => pics(url, async () => { const im = await loadImage(url), k = Math.min(1, 1400 / Math.max(im.naturalWidth, im.naturalHeight)); return copy(im, im.naturalWidth * k, im.naturalHeight * k); });
function shapeOf(pic: HTMLCanvasElement, b: { x: number; y: number; w: number; h: number }): Shape { const k = 260 / Math.max(b.w, b.h), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(b.w * k)); c.height = Math.max(1, Math.round(b.h * k)); const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(pic, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, on = new Uint8Array(c.width * c.height); for (let i = 0; i < on.length; i++) on[i] = d[i * 4 + 3] > 110 ? 1 : 0; return { w: c.width, h: c.height, on }; }
/** A first guess for the points of a garment picture, from its outline alone. */
export function guess(item: Pick<Item, "category" | "subcategory">, pic: HTMLCanvasElement): Points { const b = bounds(pic), short = ["T-shirt", "Polo shirt", "Shorts"].includes(item.subcategory), p = (b && fromOutline(kindOf(item), shapeOf(pic, b))) ?? guessPoints(kindOf(item), short, b?.row ?? (() => null)); return b ? Object.fromEntries(Object.entries(p).map(([k, v]) => [k, [(b.x + v[0] * b.w) / pic.width, (b.y + v[1] * b.h) / pic.height] as P])) : p; }
/** Where a garment goes on a person when nobody has adjusted it: worked out from its points and the points of the photo. */
export function startPlace(item: Item, from: Points, pic: { width: number; height: number }, p: Person): Place { const to = place(item, scaled(from, pic.width, pic.height), p.points), flat = kindOf(item) === "flat"; return { ...DEFAULTS, arms: !flat, neck: !flat, to: scaled(to, 1 / p.w, 1 / p.h) }; }
export const clothOf = (item: Item, pic: HTMLCanvasElement, s: Pick<Saved, "from" | "single">, at: Place): Cloth => ({ item, pic, from: s.from, single: s.single, place: at });
/** Nobody at all: the clothes keep their places and only they are seen. */
export const nobody = (p: Person): Person => ({ w: p.w, h: p.h, points: p.points, photo: canvas(p.w, p.h), arms: null, head: null, body: null });
/** A garment that can be drawn: its picture, its points and where it goes. */
export type Piece = { item: Item; key: string; pic: () => Promise<HTMLCanvasElement>; from: Points | ((pic: HTMLCanvasElement) => Points); single: boolean; open?: boolean; under?: number; /** Its hem is let down until it shows. */ long?: boolean; /** Drawn over everything, such as a collar folded out. */ over?: boolean; place?: Place };
export async function draw(key: string, p: Person, list: Piece[], alone = false) {
  const set = await Promise.all(list.map(async l => { const pic = await l.pic(), from = typeof l.from === "function" ? l.from(pic) : l.from; return { l, cloth: { ...clothOf(l.item, pic, { from, single: l.single }, l.place ?? startPlace(l.item, from, pic, p)), open: l.open, under: l.under } }; }));
  // The hem of a top that is tucked under another one comes out below it.
  set.forEach((a, n) => { const over = a.l.under != null && set.slice(n + 1).find(b => kindOf(b.l.item) === "top" && b.cloth.place.arms); if (!over) return; const to = { ...a.cloth.place.to }, t = over.cloth.place.to; for (const h of ["hemL", "hemF", "hemR"]) { const y = t[h][1] + a.l.under!; if (a.l.long || to[h][1] > y) to[h] = [t[h][0], y]; } a.cloth.place = { ...a.cloth.place, to }; });
  const on = await Promise.all(set.map(async ({ l, cloth }) => { if (l.over) cloth.place = { ...cloth.place, arms: false }; return { cloth, layers: await layers([key, p.w, l.key, l.item.category, l.item.subcategory, l.item.fit, l.open ? "open" : "", JSON.stringify([cloth.from, l.single, cloth.place])].join("|"), async () => layer(p, cloth)) }; }));
  return compose(p, on, alone);
}
/** Draws the outfit. Pieces without points are left out. */
export const dress = (key: string, p: Person, list: { item: Item; place?: Place }[], alone = false) => draw(key, p, list.filter(l => isReady(l.item)).map(({ item, place }) => ({ item, key: imageOf(item), pic: () => pictureOf(imageOf(item)), from: item.studio!.from, single: item.studio!.single, place })), alone);
