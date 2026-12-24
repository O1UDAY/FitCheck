import { z } from "zod";
import { one, q } from "@/lib/server/db";
import { authed, body } from "@/lib/server/http";
export const GET = authed(async ({ user }) => ({ lookbooks: await q(`select l.*, coalesce((select json_agg(o.outfit_id order by o.position) from lookbook_outfits o where o.lookbook_id=l.id),'[]') as outfits from lookbooks l where l.user_id=$1 order by l.created_at desc`, [user.id]) }));
export const POST = authed(async ({ req, user }) => {
  const b = await body(req, z.object({ name: z.string().trim().min(1, "is needed").max(80), note: z.string().max(500).default("") }));
  return { lookbook: await one("insert into lookbooks(user_id,name,note) values ($1,$2,$3) returning *", [user.id, b.name, b.note]) };
});
