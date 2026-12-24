import { authed, HttpError, limit } from "@/lib/server/http";
import { mapName } from "@/lib/trips/read";
import { searchPlaces } from "@/lib/server/weather";
export const GET = authed(async ({ req, user }) => {
  const name = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (name.length < 2) return { places: [] };
  await limit(`places:${user.id}`, 200, 3600);
  try { return { places: await searchPlaces(mapName(name)) }; } catch (e) { console.error(e); throw new HttpError(502, "Place search is not answering. Check the connection and try again."); }
});
