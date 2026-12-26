import { authed } from "@/lib/server/http";
import { takeIdea } from "@/lib/server/friends";
export const POST = authed(async ({ user, params }) => ({ outfit: await takeIdea(user.id, params.id, true) }));
export const DELETE = authed(async ({ user, params }) => { await takeIdea(user.id, params.id, false); });
