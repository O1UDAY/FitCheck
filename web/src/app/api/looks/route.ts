import { z } from "zod";
import { one, q, tx } from "@/lib/server/db";
import { allOrNothing, dropFiles, saveImage } from "@/lib/server/files";
import { authed, form, HttpError, limit } from "@/lib/server/http";
import { ownItems } from "@/lib/server/items";
import { lookKey, lookOf, POSES } from "@/lib/looks";
/** Enough for every pair of a large wardrobe. The oldest photos go first, and can be made again. */
const KEEP = 400;
export const GET = authed(async ({ user }) => ({ looks: await q("select key,file_id file from looks where user_id=$1", [user.id]) }));
/** Stores a photo that the owner's own computer made. */
export const POST = authed(async ({ req, user }) => {
  await limit(`looks:${user.id}`, 300, 3600);
  const f = await form(req), pic = f.get("photo"), ids = z.array(z.uuid()).min(2).max(12).safeParse(String(f.get("items") ?? "").split(",")), pose = z.enum(POSES).safeParse(String(f.get("pose") ?? "Front"));
  if (!(pic instanceof Blob) || !ids.success || !pose.success) throw new HttpError(400, "The photo or its pieces are missing.");
  const look = lookOf(await ownItems(user.id, ids.data)); if (!look) throw new HttpError(400, "A photo needs a top and a bottom that have pictures.");
  const key = lookKey(look.on, pose.data), old = await one<{ file_id: string }>("select file_id from looks where user_id=$1 and key=$2", [user.id, key]);
  const file = await allOrNothing(user.id, async keep => { const s = await keep(saveImage(user.id, "look", pic, { max: 1600, alpha: true })); await q("insert into looks(user_id,key,item_ids,file_id) values ($1,$2,$3,$4) on conflict (user_id,key) do update set file_id=excluded.file_id, created_at=now()", [user.id, key, look.on.map(i => i.id), s.id]); return s.id; });
  const over = await q<{ file_id: string }>("select file_id from looks where user_id=$1 order by created_at desc offset $2", [user.id, KEEP]);
  await dropFiles(user.id, [old?.file_id, ...over.map(o => o.file_id)]); return { key, file };
});
/** Removes every photo made for this account. */
export const DELETE = authed(async ({ user }) => { const all = await tx(({ q }) => q<{ file_id: string }>("select file_id from looks where user_id=$1", [user.id])); await dropFiles(user.id, all.map(o => o.file_id)); });
