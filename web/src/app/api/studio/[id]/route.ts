import { authed, form } from "@/lib/server/http";
import { saveCloth } from "@/lib/server/studio";
export const POST = authed(async ({ req, user, params }) => ({ item: await saveCloth(user.id, params.id, await form(req)) }));
