import { z } from "zod";
import { q } from "@/lib/server/db";
import { dropFiles } from "@/lib/server/files";
import { authed, notFound } from "@/lib/server/http";
export const DELETE = authed(async ({ user, params }) => { if (!z.uuid().safeParse(params.pin).success) throw notFound("That pin"); const [p] = await q<{ file_id: string | null }>("delete from pins where user_id=$1 and board_id=$2 and id=$3 returning file_id", [user.id, params.id, params.pin]); if (!p) throw notFound("That pin"); await dropFiles(user.id, [p.file_id]); });
