import { one, q } from "@/lib/server/db";
import { dropFiles, saveImage } from "@/lib/server/files";
import { authed, body, form, HttpError, notFound } from "@/lib/server/http";
import { photoMeta } from "@/lib/server/photos";
type P = { file_id: string; mask_file: string | null };
const own = async (u: string, id: string) => { const p = await one<P>("select file_id,mask_file from photos where user_id=$1 and id=$2", [u, id]); if (!p) throw notFound("That photo"); return p; };
export const PATCH = authed(async ({ req, user, params }) => {
  await own(user.id, params.id);
  const m = await body(req, photoMeta);
  await q("update photos set pose=coalesce($3::jsonb,pose),view=coalesce($4,view),warnings=coalesce($5,warnings),studio=coalesce($6::jsonb,studio) where user_id=$1 and id=$2", [user.id, params.id, m.pose ? JSON.stringify(m.pose) : null, m.view ?? null, m.warnings ?? null, m.studio ? JSON.stringify(m.studio) : null]);
});
export const POST = authed(async ({ req, user, params }) => {
  const p = await own(user.id, params.id), mask = (await form(req)).get("mask");
  if (!(mask instanceof Blob)) throw new HttpError(400, "The mask is missing.");
  const k = await saveImage(user.id, "mask", mask, { alpha: true, max: 1600 });
  await q("update photos set mask_file=$3 where user_id=$1 and id=$2", [user.id, params.id, k.id]);
  await dropFiles(user.id, [p.mask_file]);
  return { mask_file: k.id };
});
/** Deletes the photo and every generated try-on made from it. */
export const DELETE = authed(async ({ user, params }) => {
  const p = await own(user.id, params.id);
  const jobs = await q<{ result_file: string | null }>("delete from jobs where user_id=$1 and photo_id=$2 returning result_file", [user.id, params.id]);
  const covers = await q<{ cover_file: string | null }>("delete from outfits where user_id=$1 and photo_id=$2 returning cover_file", [user.id, params.id]);
  await q("delete from placements where user_id=$1 and person=$2", [user.id, params.id]);
  await q("delete from photos where user_id=$1 and id=$2", [user.id, params.id]);
  await dropFiles(user.id, [p.file_id, p.mask_file, ...jobs.map(j => j.result_file), ...covers.map(c => c.cover_file)]);
});
