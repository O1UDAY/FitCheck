import { one, q } from "@/lib/server/db";
import { authed, body } from "@/lib/server/http";
import { checkTripItems, tripInput } from "@/lib/server/trips";
export const GET = authed(async ({ user }) => ({ trips: await q("select id,name,input,plan->>'status' as status,plan->'totals' as totals,updated_at from trips where user_id=$1 order by input->'stops'->0->>'from' desc", [user.id]) }));
export const POST = authed(async ({ req, user }) => {
  const t = await body(req, tripInput); await checkTripItems(user.id, t);
  return { id: (await one<{ id: string }>("insert into trips(user_id,name,input) values ($1,$2,$3) returning id", [user.id, t.name, JSON.stringify(t)]))!.id };
});
