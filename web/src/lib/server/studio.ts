import "server-only";
import { z } from "zod";
import type { Item } from "../items";
import { one } from "./db";
import { allOrNothing, dhash, dropFiles, saveImage } from "./files";
import { HttpError } from "./http";
import { getItem } from "./items";
const n = z.number().min(-20).max(20), point = z.tuple([n, n]), points = z.record(z.string().max(10), point).refine(p => Object.keys(p).length <= 24, "too many points"), line = z.array(point).max(400);
export const clothInput = z.object({ from: points, single: z.boolean().default(false), cut: z.object({ turn: z.number(), crop: z.object({ x: n, y: n, w: n, h: n }), box: z.tuple([n, n, n, n]) }).nullable().default(null) });
/** The points a person set on their own photo, and the shapes of what stays in front of clothes. */
export const personInput = z.object({ points, arms: z.array(line).max(20), head: z.array(line).max(8) });
/** Saves a cutout made by hand and its points. The photo it was cut from is only replaced when a new one is sent. */
export async function saveCloth(u: string, id: string, f: FormData): Promise<Item> {
  const now = await getItem(u, id), blob = (k: string) => { const b = f.get(k); return b instanceof Blob && b.size ? b : null; }, cut = blob("cutout"), photo = blob("photo"), back = f.get("side") === "back"; let raw: unknown = null; try { raw = JSON.parse(String(f.get("data") ?? "null")); } catch { throw new HttpError(400, "The points are damaged. Try again."); }
  const d = back ? null : clothInput.parse(raw); if (!cut && (back || !now.cutout_file)) throw new HttpError(400, "The cutout is missing.");
  const item = await allOrNothing(u, async keep => {
    const c = cut && await keep(saveImage(u, "cutout", cut, { alpha: true, max: 1600 })), p = photo && await keep(saveImage(u, "original", photo));
    if (back) return one<Item>("update items set back_file=$3,back_photo=coalesce($4,back_photo),updated_at=now() where user_id=$1 and id=$2 returning *", [u, id, c!.id, p?.id ?? null]);
    return one<Item>("update items set cutout_file=coalesce($3,cutout_file),original_file=coalesce($4,original_file),studio=$5,phash=coalesce($6,phash),anchors=case when $3::uuid is null then anchors else null end,sample_key=case when $3::uuid is null then sample_key else null end,updated_at=now() where user_id=$1 and id=$2 returning *", [u, id, c?.id ?? null, p?.id ?? null, JSON.stringify(d), c ? await dhash(c.data) : null]);
  });
  await dropFiles(u, back ? [now.back_file, p2(photo, now.back_photo)] : [cut ? now.cutout_file : null, p2(photo, now.original_file)]); return item!;
}
const p2 = (sent: Blob | null, old: string | null) => (sent ? old : null);
