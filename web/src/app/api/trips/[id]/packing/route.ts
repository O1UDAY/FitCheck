import { z } from "zod";
import { authed, body } from "@/lib/server/http";
import { setPacked } from "@/lib/server/trips";
export const PATCH = authed(async ({ req, user, params }) => { const b = await body(req, z.object({ key: z.string().max(80), packed: z.boolean(), position: z.array(z.number().min(-10).max(10)).length(3).nullable().default(null) })); await setPacked(user.id, params.id, b.key, b.packed, b.position); });
