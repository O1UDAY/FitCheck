import { one } from "@/lib/server/db";
import { dropFiles } from "@/lib/server/files";
import { authed, notFound } from "@/lib/server/http";
export const GET = authed(async ({ user, params }) => { const job = await one("select id,status,error,result_file from jobs where user_id=$1 and id=$2", [user.id, params.id]); if (!job) throw notFound("That try-on"); return { job }; });
export const DELETE = authed(async ({ user, params }) => { const j = await one<{ result_file: string }>("delete from jobs where user_id=$1 and id=$2 returning result_file", [user.id, params.id]); if (!j) throw notFound("That try-on"); await dropFiles(user.id, [j.result_file]); });
