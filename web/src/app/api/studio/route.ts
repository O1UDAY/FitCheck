import { authed, body } from "@/lib/server/http";
import { listPlaces, placesInput, savePlaces } from "@/lib/server/studio";
export const GET = authed(async ({ user }) => ({ places: await listPlaces(user.id) }));
export const PUT = authed(async ({ req, user }) => { await savePlaces(user.id, await body(req, placesInput)); });
