import "server-only";
import { z } from "zod";
import { TYPES, type Category } from "../items";
import { one, q } from "./db";
import { allOrNothing, dropFiles, saveImage } from "./files";
import { HttpError, notFound } from "./http";
export type Wish = { id: string; list: string; name: string; category: Category; subcategory: string; colour: string; brand: string; price: number | null; currency: string; url: string; note: string; image_file: string | null; created_at: string };
const input = z.object({
  list: z.string().trim().min(1).max(40), name: z.string().trim().min(1, "is needed").max(120), category: z.enum(["tops", "bottoms", "footwear", "accessories"]), subcategory: z.string().max(40), colour: z.string().regex(/^#[0-9a-f]{6}$/i), brand: z.string().trim().max(60),
  price: z.number().min(0).max(1e9).nullable(), currency: z.string().trim().max(3), url: z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2000)]), note: z.string().max(500),
}).partial();
export const listWishes = (u: string) => q<Wish>("select * from wishes where user_id=$1 order by created_at desc,id", [u]);
export async function getWish(u: string, id: string) { const r = await one<Wish>("select * from wishes where user_id=$1 and id=$2", [u, id]); if (!r) throw notFound("That wish"); return r; }
export async function saveWish(u: string, f: FormData, id?: string) {
  let raw; try { raw = JSON.parse(String(f.get("data"))); } catch { throw new HttpError(400, "The details are missing."); }
  const d = input.parse(raw), old = id ? await getWish(u, id) : null, cat = d.category ?? old?.category, sub = d.subcategory ?? old?.subcategory, pic = f.get("image");
  if (!id && !d.name) throw new HttpError(400, "name: is needed"); if (!cat || !sub || !TYPES[cat][sub]) throw new HttpError(400, "Choose what kind of piece it is.");
  const e = Object.entries({ ...d, category: cat, subcategory: sub });
  const nid = await allOrNothing(u, async keep => {
    if (pic instanceof Blob && pic.size) e.push(["image_file", (await keep(saveImage(u, "wish", pic, { alpha: true, max: 1000 }))).id]);
    const [r] = id ? await q<{ id: string }>(`update wishes set ${e.map(([k], i) => `${k}=$${i + 3}`).join()} where user_id=$1 and id=$2 returning id`, [u, id, ...e.map(x => x[1])]) : await q<{ id: string }>(`insert into wishes(user_id,${e.map(x => x[0]).join()}) values ($1,${e.map((_, i) => `$${i + 2}`).join()}) returning id`, [u, ...e.map(x => x[1])]);
    return r.id;
  });
  const now = await getWish(u, nid); if (old?.image_file && old.image_file !== now.image_file) await dropFiles(u, [old.image_file]); return now;
}
export async function dropWish(u: string, id: string) { const w = await getWish(u, id); await q("delete from wishes where user_id=$1 and id=$2", [u, id]); await dropFiles(u, [w.image_file]); }
