import { after } from "next/server";
import { z } from "zod";
import { emailToken, hashPassword, useToken as redeem } from "@/lib/server/auth";
import { one, q } from "@/lib/server/db";
import { body, HttpError, limit, open, visitor } from "@/lib/server/http";
import { appUrl, mailConfigured, sendMail } from "@/lib/server/mail";
/** Asks for a link. The answer is the same whether or not the address has an account. */
export const POST = open(async ({ req }) => {
  const { email } = await body(req, z.object({ email: z.string().trim().toLowerCase().max(200) }));
  await limit(`reset-from:${visitor(req)}`, 20, 3600); await limit(`reset:${email}`, 5, 3600);
  const u = await one<{ id: string; email: string }>("select id,email from users where email=$1", [email]);
  // Sent after the answer, so the time it takes does not show whether the address has an account.
  if (u) after(async () => { await sendMail(u, "Reset your password", `Open this link to choose a new password. It works for one hour.\n\n${appUrl()}/reset?token=${await emailToken(u.id, "reset")}`, true); });
  return { mailConfigured: mailConfigured() };
});
export const PUT = open(async ({ req }) => {
  const { token, password } = await body(req, z.object({ token: z.string().max(200), password: z.string().min(10, "needs at least 10 characters").max(200) }));
  const id = await redeem(token, "reset");
  if (!id) throw new HttpError(400, "That link has expired or was already used. Ask for a new one.");
  await q("update users set password_hash=$2 where id=$1", [id, await hashPassword(password)]);
  await q("delete from sessions where user_id=$1", [id]);
});
