import { z } from "zod";
import { emailToken, forget, useToken as redeem } from "@/lib/server/auth";
import { q } from "@/lib/server/db";
import { authed, body, HttpError, limit, open } from "@/lib/server/http";
import { sendMail } from "@/lib/server/mail";
export const POST = open(async ({ req }) => {
  const id = await redeem((await body(req, z.object({ token: z.string().max(200) }))).token, "verify");
  if (!id) throw new HttpError(400, "That link has expired or was already used. Ask for a new one in your account.");
  await q("update users set email_verified_at=now() where id=$1", [id]); forget(id);
});
/** Sends a new confirmation link. */
export const PUT = authed(async ({ user }) => {
  await limit(`verify:${user.id}`, 5, 3600);
  const sent = await sendMail(user, "verify", await emailToken(user.id, "verify"));
  return { sent };
});
