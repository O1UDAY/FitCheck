import { z } from "zod";
import { one, q, tx } from "@/lib/server/db";
import { allOrNothing, dropFiles, saveImage } from "@/lib/server/files";
import { authed, body, form, HttpError, notFound } from "@/lib/server/http";
const own = async (u: string, id: string) => { if (!(await one("select 1 from boards where user_id=$1 and id=$2", [u, id]))) throw notFound("That moodboard"); };
/** Renames a board, or sets the order of its pins. */
export const PATCH = authed(async ({ req, user, params }) => {
  await own(user.id, params.id); const b = await body(req, z.object({ name: z.string().trim().min(1, "is needed").max(80).optional(), order: z.array(z.uuid()).max(300).optional() }));
  if (b.name) await q("update boards set name=$3 where user_id=$1 and id=$2", [user.id, params.id, b.name]);
  if (b.order) await tx(async t => { for (const [n, id] of b.order!.entries()) await t.q("update pins set position=$4 where user_id=$1 and board_id=$2 and id=$3", [user.id, params.id, id, n]); });
});
/** Adds one pin: a picture, a saved outfit or a piece of clothing. */
export const POST = authed(async ({ req, user, params }) => {
  await own(user.id, params.id); const f = await form(req), pic = f.get("image"), id = z.uuid(), outfit = f.get("outfit") ? id.parse(f.get("outfit")) : null, item = f.get("item") ? id.parse(f.get("item")) : null, note = String(f.get("note") ?? "").slice(0, 200);
  const [{ n }] = await q<{ n: number }>("select count(*)::int as n from pins where board_id=$1", [params.id]); if (n >= 300) throw new HttpError(400, "This moodboard is full. Start another one.");
  if (outfit && !(await one("select 1 from outfits where user_id=$1 and id=$2", [user.id, outfit]))) throw notFound("That outfit");
  if (item && !(await one("select 1 from items where user_id=$1 and id=$2", [user.id, item]))) throw notFound("That piece");
  if (!outfit && !item && !(pic instanceof Blob)) throw new HttpError(400, "Choose something to pin.");
  await allOrNothing(user.id, async keep => { const s = pic instanceof Blob ? await keep(saveImage(user.id, "pin", pic, { max: 1400 })) : null; await q("insert into pins(user_id,board_id,file_id,outfit_id,item_id,note,position) values ($1,$2,$3,$4,$5,$6,$7)", [user.id, params.id, s?.id ?? null, outfit, item, note, n]); });
});
export const DELETE = authed(async ({ user, params }) => { await own(user.id, params.id); const l = await q<{ file_id: string | null }>("select file_id from pins where user_id=$1 and board_id=$2", [user.id, params.id]); await q("delete from boards where user_id=$1 and id=$2", [user.id, params.id]); await dropFiles(user.id, l.map(x => x.file_id)); });
