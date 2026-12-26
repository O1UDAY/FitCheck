import { api } from "./client";
import type { Item } from "./items";
type Placed = { item_id: string; person: string; data: unknown };
/** Reads the ZIP file made by the backup page. Only that kind of file is understood. */
export async function openBackup(file: File) {
  const b = await file.arrayBuffer(), v = new DataView(b), t = new TextDecoder(); let e = b.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error("That is not a wardrobe backup.");
  const files = new Map<string, Blob>(); let at = v.getUint32(e + 16, true); for (let n = v.getUint16(e + 10, true); n > 0; n--) { if (v.getUint32(at, true) !== 0x02014b50 || v.getUint16(at + 10, true) !== 0) throw new Error("That is not a wardrobe backup, or it was changed by another program."); const size = v.getUint32(at + 20, true), len = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true), name = t.decode(new Uint8Array(b, at + 46, len)), start = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true); files.set(name, new Blob([new Uint8Array(b, start, size)], { type: name.endsWith("webp") ? "image/webp" : "image/jpeg" })); at += 46 + len + v.getUint16(at + 30, true) + v.getUint16(at + 32, true); }
  const j = files.get("toile.json"); if (!j) throw new Error("That is not a wardrobe backup."); const d = JSON.parse(await j.text()) as { items: Item[]; placements?: Placed[] }; return { items: d.items, placements: d.placements ?? [], files };
}
const FIELDS = ["name", "category", "subcategory", "colour", "colours", "pattern", "fabric", "brand", "size", "fit", "seasons", "style_tags", "favourite", "notes", "anchors", "warmth", "waterproof", "windproof", "breathability", "formality", "activities", "weight_g", "rewear_limit", "laundry", "away_note", "preloved", "quantity", "wear_count"] as const;
const same = (a: Item, b: Item) => a.id === b.id || (a.name === b.name && a.subcategory === b.subcategory && a.colour === b.colour);
/** Puts back the clothes that are not in the wardrobe yet. */
export async function restore(file: File, step: (done: number, all: number) => void) {
  const { items, files, placements } = await openBackup(file), have = (await api<{ items: Item[] }>("items")).items, todo = items.filter(i => !i.sample_key && !have.some(h => same(h, i))); let n = 0;
  for (const i of todo.reverse()) { step(n, todo.length); const f = new FormData(), d: Record<string, unknown> = Object.fromEntries(FIELDS.map(k => [k, i[k]])); d.price = i.price == null ? null : Number(i.price); d.volume_l = i.volume_l == null ? null : Number(i.volume_l); d.purchase_date = i.purchase_date ? String(i.purchase_date).slice(0, 10) : null; f.set("data", JSON.stringify(d)); const c = files.get(`pictures/${i.id}-cutout.webp`), o = files.get(`pictures/${i.id}-photo.jpg`); if (c) f.set("cutout", c); if (o) f.set("original", o); const { item } = await api<{ item: Item }>("items", "POST", f);
    // What was prepared by hand comes back too: the points, the back, and how the piece sits on the studio model.
    if (i.studio && c) { const s = new FormData(); s.set("data", JSON.stringify(i.studio)); await api(`studio/${item.id}`, "POST", s); }
    const b = files.get(`pictures/${i.id}-back.webp`), bp = files.get(`pictures/${i.id}-back.jpg`); if (b) { const s = new FormData(); s.set("side", "back"); s.set("cutout", b); if (bp) s.set("photo", bp); await api(`studio/${item.id}`, "POST", s); }
    const p = placements.find(x => x.item_id === i.id && x.person === "man"); if (p && i.studio) await api("studio", "PUT", { person: "man", places: [{ item_id: item.id, data: p.data }] }); n++; }
  return { added: n, skipped: items.length - todo.length };
}
