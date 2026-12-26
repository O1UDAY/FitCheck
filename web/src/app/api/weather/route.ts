import { z } from "zod";
import { one, q } from "@/lib/server/db";
import { authed, body, HttpError } from "@/lib/server/http";
import { browserForecasts, loadWeather } from "@/lib/server/weather";
import { dates } from "@/lib/trips/weather";
import type { Place, Stop, TripInput } from "@/lib/trips/types";
/** Weather for a few days of the planner. Days on a trip use the place of that trip, all others the home town. */
export const POST = authed(async ({ req, user }) => {
  const b = await body(req, z.object({ from: z.iso.date(), to: z.iso.date(), canFetch: z.boolean().optional(), forecasts: browserForecasts.optional() })), days = dates(b.from, b.to); if (!days.length || days.length > 14) throw new HttpError(400, "Choose up to two weeks.");
  const home = (await one<{ home: Place | null }>("select home from profiles where user_id=$1", [user.id]))?.home ?? null, trips = await q<{ input: TripInput }>("select input from trips where user_id=$1 order by created_at", [user.id]);
  const stops = days.flatMap((d): Stop[] => { const place = trips.flatMap(t => t.input.stops).findLast(s => d >= s.from && d <= s.to)?.place ?? home; return place ? [{ place, from: d, to: d }] : []; });
  if (!stops.length) return { weather: [], places: {} };
  const { weather, ask } = await loadWeather({ stops, occasions: [], manual: {} } as unknown as TripInput, b.forecasts);
  if (ask.length && b.canFetch) throw new HttpError(424, "The forecast is fetched by the browser instead.", { ask });
  return { weather, places: Object.fromEntries(stops.map(s => [s.from, s.place.name])) };
});
