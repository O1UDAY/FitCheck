import { z } from "zod";
import { fault } from "@/lib/server/faults";
import { body, limit, open, visitor } from "@/lib/server/http";
/** Pages report their own crashes here: which page and what the browser said, nothing about the visitor. */
export const POST = open(async ({ req }) => { await limit(`oops:${visitor(req)}`, 10, 3600); const b = await body(req, z.object({ place: z.string().max(200), message: z.string().max(600) })); console.error("[page]", b.place.split("?")[0], b.message); await fault("page " + b.place.split("?")[0], b.message); });
