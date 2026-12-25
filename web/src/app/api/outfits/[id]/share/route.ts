import { one, q } from "@/lib/server/db";
import { authed } from "@/lib/server/http";
import { shareOutfit } from "@/lib/server/shares";
export const GET = authed(async ({ user, params }) => ({ token: (await one<{ token: string }>("select token from shares where user_id=$1 and outfit_id=$2", [user.id, params.id]))?.token ?? null }));
export const POST = authed(async ({ user, params }) => ({ token: await shareOutfit(user.id, params.id) }));
export const DELETE = authed(async ({ user, params }) => { await q("delete from shares where user_id=$1 and outfit_id=$2", [user.id, params.id]); });
