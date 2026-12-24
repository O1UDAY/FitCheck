import { one, q } from "@/lib/server/db";
import { allOrNothing, dhash, hashDistance, saveImage } from "@/lib/server/files";
import { authed, form, HttpError } from "@/lib/server/http";
import { checkType, columns, itemInput, listItems } from "@/lib/server/items";
import type { Item } from "@/lib/items";
export const GET = authed(async ({ user }) => ({ items: await listItems(user.id) }));
export const POST = authed(async ({ req, user }) => {
  const f = await form(req);
  let raw: unknown;
  try { raw = JSON.parse(String(f.get("data"))); } catch { throw new HttpError(400, "The details of this piece are missing."); }
  const meta = itemInput.required({ name: true, category: true, subcategory: true }).parse(raw);
  checkType(meta);
  const original = f.get("original"), cutout = f.get("cutout");
  return allOrNothing(user.id, async keep => {
    const c = cutout instanceof Blob ? await keep(saveImage(user.id, "cutout", cutout, { alpha: true, max: 1400 })) : null;
    const o = original instanceof Blob ? await keep(saveImage(user.id, "original", original)) : null;
    const pic = c ?? o, hash = pic && (await dhash(pic.data));
    const near = hash ? (await q<{ id: string; name: string; phash: string }>("select id,name,phash from items where user_id=$1 and phash is not null and category=$2", [user.id, meta.category])).filter(r => hashDistance(r.phash, hash) <= 6) : [];
    const cols = columns(meta);
    const item = await one<Item>(`insert into items(user_id,original_file,cutout_file,phash,${cols.names.join()}) values ($1,$2,$3,$4,${cols.names.map((_, i) => "$" + (i + 5)).join()}) returning *`, [user.id, o?.id ?? null, c?.id ?? null, hash, ...cols.values]);
    return { item, similar: near.map(({ id, name }) => ({ id, name })) };
  });
});
