import { one } from "@/lib/server/db";
import { dhash, dropFiles, saveImage } from "@/lib/server/files";
import { authed, body, form, HttpError } from "@/lib/server/http";
import { checkType, columns, deleteItem, getItem, itemInput } from "@/lib/server/items";
import type { Item } from "@/lib/items";
export const GET = authed(async ({ user, params }) => ({ item: await getItem(user.id, params.id) }));
export const PATCH = authed(async ({ req, user, params }) => {
  const now = await getItem(user.id, params.id), patch = await body(req, itemInput);
  checkType({ category: patch.category ?? now.category, subcategory: patch.subcategory ?? now.subcategory });
  const c = columns(patch);
  if (!c.names.length) return { item: now };
  return { item: await one<Item>(`update items set updated_at=now(),${c.names.map((n, i) => `${n}=$${i + 3}`).join()} where user_id=$1 and id=$2 returning *`, [user.id, params.id, ...c.values]) };
});
/** A new picture also ends the ties to the old one: the ready-made sample shape, the garment points and the duplicate check. */
export const POST = authed(async ({ req, user, params }) => {
  const now = await getItem(user.id, params.id), f = await form(req), cut = f.get("cutout"), /** A redrawn picture never pushes out the only real one. */ keep = f.get("keep") === "1" && !now.original_file && !!now.cutout_file;
  if (cut instanceof Blob) { const s = await saveImage(user.id, "cutout", cut, { alpha: true, max: 1400 }); const item = await one<Item>("update items set cutout_file=$3,phash=$4,sample_key=null,anchors=null,studio=null,original_file=coalesce($5,original_file) where user_id=$1 and id=$2 returning *", [user.id, params.id, s.id, await dhash(s.data), keep ? now.cutout_file : null]); if (!keep) await dropFiles(user.id, [now.cutout_file]); return { item }; }
  throw new HttpError(400, "Choose a file first.");
});
export const DELETE = authed(async ({ user, params }) => { await deleteItem(user.id, params.id); });
