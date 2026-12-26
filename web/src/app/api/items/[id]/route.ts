import { one } from "@/lib/server/db";
import { dhash, dropFiles, saveImage, saveModel } from "@/lib/server/files";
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
/** A new picture also ends the ties to the old one: the ready-made sample shape, the garment points and the duplicate check. Adds or replaces the cutout or the optional 3D file. */
export const POST = authed(async ({ req, user, params }) => {
  const now = await getItem(user.id, params.id), f = await form(req), cut = f.get("cutout"), glb = f.get("model");
  if (cut instanceof Blob) { const s = await saveImage(user.id, "cutout", cut, { alpha: true, max: 1400 }); const item = await one<Item>("update items set cutout_file=$3,phash=$4,sample_key=null,anchors=null,studio=null where user_id=$1 and id=$2 returning *", [user.id, params.id, s.id, await dhash(s.data)]); await dropFiles(user.id, [now.cutout_file]); return { item }; }
  if (glb instanceof Blob) { const s = await saveModel(user.id, glb); const item = await one<Item>("update items set model_file=$3 where user_id=$1 and id=$2 returning *", [user.id, params.id, s.id]); await dropFiles(user.id, [now.model_file]); return { item }; }
  throw new HttpError(400, "Choose a file first.");
});
export const DELETE = authed(async ({ user, params }) => { await deleteItem(user.id, params.id); });
