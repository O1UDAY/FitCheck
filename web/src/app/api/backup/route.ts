import { crc32 } from "node:zlib";
import { q } from "@/lib/server/db";
import { readOwned } from "@/lib/server/files";
import { authed, limit } from "@/lib/server/http";
import { listItems } from "@/lib/server/items";
import { listOutfits } from "@/lib/server/outfits";
import { listPlaces } from "@/lib/server/studio";
const cell = (v: unknown) => { const s = v == null ? "" : Array.isArray(v) ? v.join("; ") : String(v); return `"${(/^[=+\-@\t]/.test(s) && !/^-?[\d.]+$/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
/** The whole wardrobe as one ZIP file: a table to read, the full details, and every picture. Sent piece by piece, so a small server never holds it all. */
export const GET = authed(async ({ user }) => {
  await limit(`backup:${user.id}`, 6, 3600);
  const items = await listItems(user.id), outfits = await listOutfits(user.id), placements = await listPlaces(user.id), trips = await q("select name,input,created_at from trips where user_id=$1", [user.id]), cols = ["name", "category", "subcategory", "colour", "pattern", "fabric", "brand", "size", "fit", "seasons", "style_tags", "price", "purchase_date", "wear_count", "last_worn", "laundry", "away_note", "notes"] as const;
  const jobs: [string, () => Promise<Buffer | null>][] = [["wardrobe.csv", async () => Buffer.from("\ufeff" + [cols.join(), ...items.map(i => cols.map(c => cell(i[c])).join())].join("\r\n"))], ["toile.json", async () => Buffer.from(JSON.stringify({ made: new Date().toISOString(), version: 2, items, outfits, trips, placements }, null, 1))]];
  for (const i of items) for (const [id, kind] of [[i.cutout_file, "cutout.webp"], [i.original_file, "photo.jpg"], [i.back_file, "back.webp"], [i.back_photo, "back.jpg"]] as const) if (id) jobs.push([`pictures/${i.id}-${kind}`, async () => (await readOwned(user.id, id).catch(() => null))?.data ?? null]);
  for (const o of outfits) if (o.cover_file) jobs.push([`outfits/${o.id}.webp`, async () => (await readOwned(user.id, o.cover_file!).catch(() => null))?.data ?? null]);
  const list: Buffer[] = []; let at = 0, n = 0; const now = new Date(), time = (now.getHours() << 11) | (now.getMinutes() << 5), date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const head = (name: Buffer, d: Buffer) => { const h = Buffer.alloc(26); h.writeUInt16LE(20, 0); h.writeUInt16LE(0x800, 2); h.writeUInt16LE(time, 6); h.writeUInt16LE(date, 8); h.writeUInt32LE(crc32(d), 10); h.writeUInt32LE(d.length, 14); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(name.length, 22); return h; };
  const stream = new ReadableStream<Uint8Array>({ async pull(c) {
    while (n < jobs.length) { const [path, get] = jobs[n++], d = await get(); if (!d) continue; const name = Buffer.from(path), h = head(name, d), tail = Buffer.alloc(14); tail.writeUInt32LE(at, 10); list.push(Buffer.concat([Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), h, tail, name])); const out = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), h, name, d]); at += out.length; c.enqueue(out); return; }
    const dir = Buffer.concat(list), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 8); e.writeUInt16LE(list.length, 10); e.writeUInt32LE(dir.length, 12); e.writeUInt32LE(at, 16); c.enqueue(Buffer.concat([dir, e])); c.close();
  } });
  return new Response(stream, { headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="wardrobe-${now.toISOString().slice(0, 10)}.zip"`, "Cache-Control": "no-store" } });
});
