import { q } from "@/lib/server/db";
import { authed, HttpError, limit } from "@/lib/server/http";
import { deleteItem } from "@/lib/server/items";
import { addSamples } from "@/lib/server/samples";
/** Ready-made pieces exist for the automated tests only. A real wardrobe holds nothing but its owner's clothes. */
export const POST = authed(async ({ user }) => { if (process.env.TEST_CLOTHES !== "1") throw new HttpError(404, "There is nothing here."); await limit(`samples:${user.id}`, 10, 3600); return { added: await addSamples(user.id) }; });
export const DELETE = authed(async ({ user }) => { for (const r of await q<{ id: string }>("select id from items where user_id=$1 and sample_key is not null", [user.id])) await deleteItem(user.id, r.id); });
