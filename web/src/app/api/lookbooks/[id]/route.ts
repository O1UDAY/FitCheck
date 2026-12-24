import { z } from "zod";
import { one, q, tx } from "@/lib/server/db";
import { authed, body, notFound } from "@/lib/server/http";
const own = async (u: string, id: string) => { if (!(await one("select 1 from lookbooks where user_id=$1 and id=$2", [u, id]))) throw notFound("That lookbook"); };
export const PATCH = authed(async ({ req, user, params }) => {
  await own(user.id, params.id);
  const b = await body(req, z.object({ name: z.string().trim().min(1).max(80).optional(), note: z.string().max(500).optional(), outfits: z.array(z.uuid()).max(100).refine(l => new Set(l).size === l.length, "the same outfit is listed twice").optional() }));
  if (b.outfits && (await q("select id from outfits where user_id=$1 and id=any($2::uuid[])", [user.id, b.outfits])).length !== new Set(b.outfits).size) throw notFound("One of those outfits");
  await tx(async t => {
    await t.q("update lookbooks set name=coalesce($3,name),note=coalesce($4,note) where user_id=$1 and id=$2", [user.id, params.id, b.name ?? null, b.note ?? null]);
    if (!b.outfits) return;
    await t.q("delete from lookbook_outfits where user_id=$1 and lookbook_id=$2", [user.id, params.id]);
    for (const [i, o] of b.outfits.entries()) await t.q("insert into lookbook_outfits(user_id,lookbook_id,outfit_id,position) values ($1,$2,$3,$4)", [user.id, params.id, o, i]);
  });
});
export const DELETE = authed(async ({ user, params }) => { await own(user.id, params.id); await q("delete from lookbooks where user_id=$1 and id=$2", [user.id, params.id]); });
