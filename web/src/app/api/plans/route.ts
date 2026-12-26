import { z } from "zod";
import { authed, body } from "@/lib/server/http";
import { listPlans, planInput, savePlan } from "@/lib/server/plans";
export const GET = authed(async ({ req, user }) => { const s = new URL(req.url).searchParams, d = z.iso.date(), { from, to } = z.object({ from: d, to: d }).parse({ from: s.get("from"), to: s.get("to") }); return { plans: await listPlans(user.id, from, to) }; });
export const POST = authed(async ({ req, user }) => ({ plan: await savePlan(user.id, await body(req, planInput.partial().required({ date: true, item_ids: true }))) }));
