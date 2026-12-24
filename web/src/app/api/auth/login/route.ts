import { z } from "zod";
import { checkPassword, startSession } from "@/lib/server/auth";
import { one, q } from "@/lib/server/db";
import { body, HttpError, limit, open, visitor } from "@/lib/server/http";
export const POST = open(async ({ req }) => {
  const { email, password } = await body(req, z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) }));
  await limit(`login-from:${visitor(req)}`, 60, 900); await limit(`login:${email}`, 10, 900);
  const u = await one<{ id: string; password_hash: string }>("select id,password_hash from users where email=$1", [email]);
  if (!(await checkPassword(password, u?.password_hash)) || !u) throw new HttpError(401, "That email and password do not match.");
  await q("delete from rate_limits where key=$1", [`login:${email}`]);
  await startSession(u.id);
});
