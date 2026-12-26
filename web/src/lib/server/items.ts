import "server-only";
import { z } from "zod";
import { TYPES, type Category, type Item } from "../items";
import { one, q } from "./db";
import { HttpError, notFound } from "./http";
import { dropFiles } from "./files";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "must be a colour like #1a2b3c");
const words = (n = 20) => z.array(z.string().trim().min(1).max(40)).max(n);
export const itemInput = z.object({
  name: z.string().trim().min(1, "is needed").max(80), category: z.enum(["tops", "bottoms", "footwear", "accessories", "basics"]), subcategory: z.string().max(40),
  colour: hex, colours: z.array(hex).max(6), pattern: z.string().max(20), fabric: z.string().max(60), brand: z.string().max(60), size: z.string().max(20), fit: z.string().max(20),
  seasons: words(4), style_tags: words(), price: z.number().min(0).max(1e7).nullable(), purchase_date: z.iso.date().nullable(), favourite: z.boolean(), notes: z.string().max(1000),
  anchors: z.record(z.string().max(20), z.tuple([z.number(), z.number()])).nullable(),
  warmth: z.int().min(0).max(5).nullable(), waterproof: z.boolean().nullable(), windproof: z.boolean().nullable(), breathability: z.int().min(1).max(5).nullable(), formality: z.int().min(1).max(5).nullable(),
  activities: words(), weight_g: z.int().min(1).max(20000).nullable(), volume_l: z.number().positive().max(100).nullable(), rewear_limit: z.int().min(1).max(99).nullable(), laundry: z.enum(["clean", "dirty", "washing", "away", "stored", "gone"]), preloved: z.boolean(), gone_on: z.iso.date().nullable(), away_note: z.string().max(120), quantity: z.int().min(1).max(50),
  wear_count: z.int().min(0).max(100000),
}).partial();
export type ItemInput = z.infer<typeof itemInput>;
export function checkType(i: ItemInput) { if (i.category && i.subcategory && !TYPES[i.category as Category][i.subcategory]) throw new HttpError(400, `${i.subcategory} is not a type of ${i.category}.`); }
const JSONB = new Set(["anchors"]);
export function columns(i: ItemInput) {
  const e = Object.entries(i).filter(([, v]) => v !== undefined);
  return { names: e.map(([k]) => k), values: e.map(([k, v]) => (JSONB.has(k) && v ? JSON.stringify(v) : v)) };
}
export const listItems = (userId: string) => q<Item>("select * from items where user_id=$1 order by created_at desc, id", [userId]);
export async function getItem(userId: string, id: string) { const r = await one<Item>("select * from items where user_id=$1 and id=$2", [userId, id]); if (!r) throw notFound("That piece"); return r; }
export async function ownItems(userId: string, ids: string[]) { const r = await q<Item>("select * from items where user_id=$1 and id=any($2::uuid[])", [userId, ids]); if (r.length !== new Set(ids).size) throw notFound("One of those pieces"); return r; }
export async function deleteItem(userId: string, id: string) {
  const i = await getItem(userId, id);
  const looks = await q<{ file_id: string }>("select file_id from looks where user_id=$1 and $2=any(item_ids)", [userId, id]);
  await q("delete from items where user_id=$1 and id=$2", [userId, id]);
  await dropFiles(userId, [i.original_file, i.cutout_file, i.model_file, i.back_file, i.back_photo, ...looks.map(l => l.file_id)]);
}
