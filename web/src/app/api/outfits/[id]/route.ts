import { z } from "zod";
import { q } from "@/lib/server/db";
import { dropFiles } from "@/lib/server/files";
import { authed, body, form } from "@/lib/server/http";
import { getOutfit, saveOutfit } from "@/lib/server/outfits";
export const GET = authed(async ({ user, params }) => ({ outfit: await getOutfit(user.id, params.id) }));
export const PUT = authed(async ({ req, user, params }) => ({ outfit: await saveOutfit(user.id, await form(req), params.id) }));
export const PATCH = authed(async ({ req, user, params }) => {
  await getOutfit(user.id, params.id);
  const b = await body(req, z.object({ name: z.string().trim().min(1).max(80).optional(), tags: z.array(z.string().max(30)).max(12).optional(), favourite: z.boolean().optional() }));
  await q("update outfits set name=coalesce($3,name),tags=coalesce($4,tags),favourite=coalesce($5,favourite) where user_id=$1 and id=$2", [user.id, params.id, b.name ?? null, b.tags ?? null, b.favourite ?? null]);
});
export const DELETE = authed(async ({ user, params }) => {
  const o = await getOutfit(user.id, params.id);
  await q("delete from outfits where user_id=$1 and id=$2", [user.id, params.id]);
  await dropFiles(user.id, [o.cover_file]);
});
