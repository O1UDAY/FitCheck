import { q } from "@/lib/server/db";
import { authed, limit } from "@/lib/server/http";
import { deleteItem } from "@/lib/server/items";
import { addSamples } from "@/lib/server/samples";
export const POST = authed(async ({ user }) => { await limit(`samples:${user.id}`, 10, 3600); return { added: await addSamples(user.id) }; });
export const DELETE = authed(async ({ user }) => { for (const r of await q<{ id: string }>("select id from items where user_id=$1 and sample_key is not null", [user.id])) await deleteItem(user.id, r.id); });
