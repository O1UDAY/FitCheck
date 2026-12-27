import { z } from "zod";
import { one } from "@/lib/server/db";
import { authed, form, HttpError } from "@/lib/server/http";
import { isType, redraw, redrawOn, redrawsLeft } from "@/lib/server/redraw";
const agreed = async (u: string) => (await one<{ redraw: boolean | null }>("select redraw from profiles where user_id=$1", [u]))?.redraw ?? null;
export const GET = authed(async ({ user }) => (redrawOn() ? { on: true, agreed: await agreed(user.id), left: await redrawsLeft(user.id) } : { on: false, agreed: null, left: 0 }));
const input = z.object({ category: z.string().max(20), subcategory: z.string().max(40), colour: z.string().regex(/^#[0-9a-f]{6}$/i), dark: z.boolean(), seed: z.int().min(0).max(1e9) }).refine(d => isType(d.category, d.subcategory), "Choose the type of this piece first");
/** Sends one cut out garment to be redrawn. Nothing is stored here: the person looks at the result first. */
export const POST = authed(async ({ req, user }) => {
  if (!(await agreed(user.id))) throw new HttpError(403, "Allow redrawing first. You can do that in Account.");
  const f = await form(req), picture = f.get("picture"); let raw: unknown; try { raw = JSON.parse(String(f.get("data"))); } catch { throw new HttpError(400, "The request was not complete."); }
  if (!(picture instanceof Blob) || picture.size > 3e6) throw new HttpError(400, "Choose a picture first.");
  return new Response(new Uint8Array(await redraw(user.id, picture, input.parse(raw))), { headers: { "Content-Type": "image/webp", "Cache-Control": "no-store" } });
});
