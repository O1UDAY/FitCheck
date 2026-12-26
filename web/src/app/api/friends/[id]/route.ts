import { z } from "zod";
import { q } from "@/lib/server/db";
import { authed, body, limit, notFound } from "@/lib/server/http";
import { friendItems, sendIdea, unfriend } from "@/lib/server/friends";
export const GET = authed(async ({ user, params }) => ({ items: await friendItems(user.id, params.id) }));
/** Turns showing my own clothes to this friend on or off. */
export const PATCH = authed(async ({ req, user, params }) => { const { shows } = await body(req, z.object({ shows: z.boolean() })); if (!(await q("update friends set shows=$3 where user_id=$1 and friend_id=$2 returning 1", [user.id, params.id, shows])).length) throw notFound("That friend"); });
export const POST = authed(async ({ req, user, params }) => { await limit(`idea:${user.id}`, 60, 3600); await sendIdea(user.id, params.id, await body(req, z.object({ name: z.string().trim().min(1, "is needed").max(80), note: z.string().trim().max(300).default(""), item_ids: z.array(z.uuid()).min(1).max(12) }))); });
export const DELETE = authed(async ({ user, params }) => { await unfriend(user.id, params.id); });
