import { authed, form } from "@/lib/server/http";
import { dropWish, getWish, saveWish } from "@/lib/server/wishes";
export const GET = authed(async ({ user, params }) => ({ wish: await getWish(user.id, params.id) }));
export const PUT = authed(async ({ req, user, params }) => ({ wish: await saveWish(user.id, await form(req), params.id) }));
export const DELETE = authed(async ({ user, params }) => { await dropWish(user.id, params.id); });
