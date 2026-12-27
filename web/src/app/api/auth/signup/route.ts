import { after } from "next/server";
import { z } from "zod";
import { emailToken, hashPassword, startSession } from "@/lib/server/auth";
import { tx } from "@/lib/server/db";
import { body, HttpError, limit, open, visitor } from "@/lib/server/http";
import { mailConfigured, sendMail } from "@/lib/server/mail";

const schema = z.object({ email: z.email("needs to be a real address").trim().toLowerCase().max(200), password: z.string().min(10, "needs at least 10 characters").max(200), name: z.string().trim().max(60).default("") });
export const POST = open(async ({ req }) => {
  const { email, password, name } = await body(req, schema);
  await limit(`signup-from:${visitor(req)}`, Number(process.env.SIGNUPS_PER_HOUR || 20), 3600); await limit(`signup:${email}`, 8, 900);
  const hash = await hashPassword(password);
  const id = await tx(async t => {
    const [u] = await t.q<{ id: string }>("insert into users(email,password_hash) values ($1,$2) on conflict (email) do nothing returning id", [email, hash]);
    if (!u) return null;
    await t.q("insert into profiles(user_id,display_name) values ($1,$2)", [u.id, name || email.split("@")[0]]);
    return u.id;
  });
  if (!id) throw new HttpError(409, "An account with that email already exists. Log in or reset the password.");
  await startSession(id);
  // Sending can take seconds, and the new visitor should not wait for it.
  if (mailConfigured()) after(async () => { await sendMail({ id, email }, "verify", await emailToken(id, "verify")); }); else await sendMail({ id, email }, "verify", await emailToken(id, "verify"));
});
