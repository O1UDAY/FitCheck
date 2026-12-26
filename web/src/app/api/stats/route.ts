import { one, q } from "@/lib/server/db";
import { authed } from "@/lib/server/http";
/** Every wear by day, and the outfits worn. The page works out the numbers for the period you choose. */
export const GET = authed(async ({ user }) => ({
  wears: await q("select item_id as id,to_char(date,'YYYY-MM-DD') as date from wears where user_id=$1 order by date", [user.id]),
  outfits: await q("select item_ids as ids,to_char(date,'YYYY-MM-DD') as date from plans where user_id=$1 and worn order by date", [user.id]),
  since: (await one<{ d: string | null }>("select to_char(min(date),'YYYY-MM-DD') as d from wears where user_id=$1", [user.id]))?.d ?? null,
}));
