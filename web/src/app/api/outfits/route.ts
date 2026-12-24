import { authed, form } from "@/lib/server/http";
import { listOutfits, saveOutfit } from "@/lib/server/outfits";
export const GET = authed(async ({ user }) => ({ outfits: await listOutfits(user.id) }));
export const POST = authed(async ({ req, user }) => ({ outfit: await saveOutfit(user.id, await form(req)) }));
