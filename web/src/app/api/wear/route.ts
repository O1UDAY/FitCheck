import { z } from "zod";
import { q } from "@/lib/server/db";
import { authed, body } from "@/lib/server/http";
import { ownItems } from "@/lib/server/items";
/** Marks pieces as worn today. */
export const POST = authed(async ({ req, user }) => {
  const { ids } = await body(req, z.object({ ids: z.array(z.uuid()).min(1).max(20) }));
  await ownItems(user.id, ids);
  await q("update items set wear_count=wear_count+1,last_worn=current_date where user_id=$1 and id=any($2::uuid[])", [user.id, ids]);
});
