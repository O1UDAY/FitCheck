import { after } from "next/server";
import { z } from "zod";
import { one, q } from "@/lib/server/db";
import { authed, body, HttpError, limit, notFound } from "@/lib/server/http";
import { ownItems } from "@/lib/server/items";
import { runJob, tryonConfigured } from "@/lib/server/tryon";
export const GET = authed(async ({ user }) => {
  await q("update jobs set status='failed',error='The server restarted before this finished.' where user_id=$1 and status in ('queued','running') and updated_at<now()-interval '10 minutes'", [user.id]);
  return { configured: tryonConfigured(), jobs: await q("select id,status,error,photo_id,item_ids,result_file,created_at from jobs where user_id=$1 order by created_at desc limit 40", [user.id]) };
});
export const POST = authed(async ({ req, user }) => {
  const b = await body(req, z.object({ photo_id: z.uuid(), item_ids: z.array(z.uuid()).min(1).max(9), consent: z.literal(true, "is needed before a photo leaves this site") }));
  if (!tryonConfigured()) throw new HttpError(503, "Realistic try-on is not set up on this site yet. It needs a FASHN key in the server settings. Nothing was sent.");
  await limit(`tryon:${user.id}`, 20, 3600);
  const p = await one<{ file_id: string }>("select file_id from photos where user_id=$1 and id=$2", [user.id, b.photo_id]);
  if (!p) throw notFound("That photo");
  const items = await ownItems(user.id, b.item_ids);
  const j = await one<{ id: string }>("insert into jobs(user_id,photo_id,item_ids,provider,status,consent_at) values ($1,$2,$3,'fashn','queued',now()) returning id", [user.id, b.photo_id, b.item_ids]);
  after(() => runJob(j!.id, user.id, p.file_id, items));
  return { id: j!.id };
});
