import { z } from "zod";
import { one, q } from "@/lib/server/db";
import { authed, body } from "@/lib/server/http";
export const GET = authed(async ({ user }) => ({ boards: await q("select b.id,b.name,coalesce((select json_agg(json_build_object('id',p.id,'file_id',p.file_id,'outfit_id',p.outfit_id,'item_id',p.item_id,'note',p.note) order by p.position,p.created_at) from pins p where p.board_id=b.id),'[]') as pins from boards b where b.user_id=$1 order by b.created_at desc", [user.id]) }));
export const POST = authed(async ({ req, user }) => { const { name } = await body(req, z.object({ name: z.string().trim().min(1, "is needed").max(80) })); return { board: await one("insert into boards(user_id,name) values ($1,$2) returning id,name", [user.id, name]) }; });
