import { one, q } from "@/lib/server/db";
import { allOrNothing, saveImage } from "@/lib/server/files";
import { authed, form, HttpError } from "@/lib/server/http";
import { photoMeta } from "@/lib/server/photos";
export const GET = authed(async ({ user }) => ({ photos: await q("select p.*,f.width,f.height from photos p join files f on f.id=p.file_id where p.user_id=$1 order by p.created_at desc", [user.id]) }));
export const POST = authed(async ({ req, user }) => {
  const f = await form(req), pic = f.get("photo"), mask = f.get("mask");
  if (!(pic instanceof Blob)) throw new HttpError(400, "Choose a photo first.");
  let raw: unknown;
  try { raw = JSON.parse(String(f.get("data") || "{}")); } catch { throw new HttpError(400, "The photo details are damaged. Try again."); }
  const m = photoMeta.parse(raw);
  return allOrNothing(user.id, async keep => {
    const s = await keep(saveImage(user.id, "person", pic, { max: 1600 })), k = mask instanceof Blob ? await keep(saveImage(user.id, "mask", mask, { alpha: true, max: 1600 })) : null;
    const r = await one<{ id: string }>("insert into photos(user_id,file_id,mask_file,view,pose,warnings) values ($1,$2,$3,$4,$5,$6) returning *", [user.id, s.id, k?.id ?? null, m.view ?? "front", m.pose ? JSON.stringify(m.pose) : null, m.warnings ?? []]);
    return { photo: { ...r, width: s.width, height: s.height } };
  });
});
