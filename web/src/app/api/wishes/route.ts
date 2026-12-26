import { authed, form } from "@/lib/server/http";
import { listWishes, saveWish } from "@/lib/server/wishes";
export const GET = authed(async ({ user }) => ({ wishes: await listWishes(user.id) }));
export const POST = authed(async ({ req, user }) => ({ wish: await saveWish(user.id, await form(req)) }));
