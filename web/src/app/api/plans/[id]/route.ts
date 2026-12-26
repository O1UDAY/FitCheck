import { authed, body, form } from "@/lib/server/http";
import { dropPlan, planInput, savePlan, setSelfie } from "@/lib/server/plans";
export const PATCH = authed(async ({ req, user, params }) => ({ plan: await savePlan(user.id, await body(req, planInput.partial()), params.id) }));
export const POST = authed(async ({ req, user, params }) => ({ plan: await setSelfie(user.id, params.id, (await form(req)).get("selfie")) }));
export const DELETE = authed(async ({ user, params }) => { await dropPlan(user.id, params.id); });
