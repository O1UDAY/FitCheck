import { z } from "zod";
import { one } from "@/lib/server/db";
import { allOrNothing, saveImage } from "@/lib/server/files";
import { authed, form, HttpError, limit, notFound } from "@/lib/server/http";
import { ownItems } from "@/lib/server/items";
/** Keeps a picture of the owner that their own computer made. No other company is involved. */
export const POST = authed(async ({ req, user }) => {
  await limit(`tryon-own:${user.id}`, 60, 3600);
  const f = await form(req), pic = f.get("picture"), b = z.object({ photo_id: z.uuid(), items: z.array(z.uuid()).min(1).max(9) }).safeParse({ photo_id: f.get("photo_id"), items: String(f.get("items") ?? "").split(",") });
  if (!(pic instanceof Blob) || !b.success) throw new HttpError(400, "The picture or its details are missing.");
  if (!(await one("select 1 from photos where user_id=$1 and id=$2", [user.id, b.data.photo_id]))) throw notFound("That photo"); await ownItems(user.id, b.data.items);
  return allOrNothing(user.id, async keep => { const s = await keep(saveImage(user.id, "tryon", pic, { max: 1600 })); return { job: await one("insert into jobs(user_id,photo_id,item_ids,provider,status,consent_at,result_file) values ($1,$2,$3,'own-computer','done',now(),$4) returning id,status,error,photo_id,item_ids,result_file,created_at", [user.id, b.data.photo_id, b.data.items, s.id]) }; });
});
