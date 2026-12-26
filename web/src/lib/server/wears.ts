import "server-only";
import type { Queryable } from "./db";
import { HttpError } from "./http";
/** Allows for a visitor whose day has already begun while the server is still on the day before. */
export function pastDay(date: string) { if (Date.parse(date) > Date.now() + 14 * 36e5) throw new HttpError(400, "That day has not come yet. Plan the outfit instead."); return date; }
/** Counts each piece once a day, however often it is marked. */
export async function addWears(t: Queryable, u: string, ids: string[], date: string) {
  await t.q(`with n as (insert into wears(user_id,item_id,date) select $1,id,$3 from items where user_id=$1 and id=any($2::uuid[]) on conflict do nothing returning item_id)
    update items set wear_count=wear_count+1,last_worn=greatest(coalesce(last_worn,$3::date),$3::date) where user_id=$1 and id in (select item_id from n)`, [u, ids, date]);
}
/** Takes a day back, except for pieces that another worn outfit of that day still holds. */
export async function dropWears(t: Queryable, u: string, ids: string[], date: string) {
  const gone = await t.q<{ item_id: string }>("delete from wears w where w.user_id=$1 and w.item_id=any($2::uuid[]) and w.date=$3 and not exists (select 1 from plans p where p.user_id=$1 and p.date=$3 and p.worn and w.item_id=any(p.item_ids)) returning w.item_id", [u, ids, date]);
  if (gone.length) await t.q("update items i set wear_count=greatest(0,wear_count-1),last_worn=case when last_worn=$3 then (select max(date) from wears where item_id=i.id) else last_worn end where user_id=$1 and id=any($2::uuid[])", [u, gone.map(g => g.item_id), date]);
}
