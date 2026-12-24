import { q, tx } from "@/lib/server/db";
import { authed, body } from "@/lib/server/http";
import { changed } from "@/lib/trips/itinerary";
import { fullTrip, getTrip, tripInput, withoutDeleted } from "@/lib/server/trips";
export const GET = authed(async ({ user, params }) => fullTrip(user.id, params.id));
export const PUT = authed(async ({ req, user, params }) => {
  const old = await getTrip(user.id, params.id), t = await withoutDeleted(user.id, await body(req, tripInput), old.input);
  await tx(async ({ q }) => {
  await q("update trips set name=$3,input=$4,updated_at=now() where user_id=$1 and id=$2", [user.id, params.id, t.name, JSON.stringify(t)]);
  // An outfit chosen for sightseeing should not stay when the activity becomes a wedding.
  const other = changed(old.input, t); if (other.length) await q("update trip_outfits set locked=false where user_id=$1 and trip_id=$2 and occasion=any($3)", [user.id, params.id, other]);
  // A new place or day is noticed while planning. Temperatures typed in by hand have to be read again here.
  if (JSON.stringify(old.input.manual) !== JSON.stringify(t.manual)) await q("delete from trip_weather where user_id=$1 and trip_id=$2", [user.id, params.id]);
  });
});
export const DELETE = authed(async ({ user, params }) => { await getTrip(user.id, params.id); await q("delete from trips where user_id=$1 and id=$2", [user.id, params.id]); });
