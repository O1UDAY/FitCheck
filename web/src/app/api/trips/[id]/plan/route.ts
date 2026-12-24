import { authed, body, limit } from "@/lib/server/http";
import { fullTrip, planAction, planTrip } from "@/lib/server/trips";
export const POST = authed(async ({ req, user, params }) => { const a = await body(req, planAction); await limit(`plan:${user.id}`, 120, 3600); await planTrip(user.id, params.id, a); return fullTrip(user.id, params.id); });
