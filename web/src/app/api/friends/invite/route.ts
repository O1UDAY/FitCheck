import { z } from "zod";
import { authed, body, limit } from "@/lib/server/http";
import { accept, invite } from "@/lib/server/friends";
export const POST = authed(async ({ user }) => { await limit(`invite:${user.id}`, 20, 3600); return { token: await invite(user.id) }; });
export const PUT = authed(async ({ req, user }) => { await limit(`accept:${user.id}`, 20, 900); return { name: await accept(user.id, (await body(req, z.object({ token: z.string().min(10).max(80) }))).token) }; });
