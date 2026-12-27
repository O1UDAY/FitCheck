import { z } from "zod";
import { checkPassword, endSession, forget } from "@/lib/server/auth";
import { one, q } from "@/lib/server/db";
import { dropFiles, dropUserFolder, saveImage } from "@/lib/server/files";
import { authed, body, form, HttpError, limit } from "@/lib/server/http";
import { mailConfigured } from "@/lib/server/mail";
import { forgetCrowd } from "@/lib/server/taste";
export const GET = authed(async ({ user }) => ({
  user, mailConfigured: mailConfigured(), profile: await one("select * from profiles where user_id=$1", [user.id]),
  outbox: await q("select id,subject,body,created_at from outbox where user_id=$1 and not sent and body like '%/verify?token=%' order by created_at desc limit 5", [user.id]),
}));
const schema = z.object({
  display_name: z.string().trim().min(1).max(60), height_cm: z.int().min(80).max(250).nullable(), measurements: z.record(z.string().max(20), z.number().min(10).max(250)),
  styles: z.array(z.string().max(30)).max(15), colours: z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(12), temp_sensitivity: z.int().min(-2).max(2), theme: z.enum(["gallery", "atelier", "cyber", "board", "closet", "street"]),
  home: z.object({ name: z.string().max(120), region: z.string().max(120), country: z.string().max(120), lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), elevation: z.number().nullable(), timezone: z.string().max(60) }).nullable(),
  redraw: z.boolean().nullable(), share_taste: z.boolean(),
  rules: z.record(z.string().max(60), z.object({ off: z.boolean().optional(), value: z.number().min(-60).max(5000).optional() })),
}).partial();
export const PATCH = authed(async ({ req, user }) => {
  const e = Object.entries(await body(req, schema));
  if (e.length) await q(`update profiles set ${e.map(([k], i) => `${k}=$${i + 2}`).join()} where user_id=$1`, [user.id, ...e.map(([k, v]) => ((k === "home" && v) || k === "measurements" || k === "rules" ? JSON.stringify(v) : v))]);
  if (e.some(([k]) => k === "share_taste")) forgetCrowd(); forget(user.id);
});
export const POST = authed(async ({ req, user }) => {
  const f = (await form(req)).get("avatar");
  if (!(f instanceof Blob)) throw new HttpError(400, "Choose a picture first.");
  const old = await one<{ avatar_file: string }>("select avatar_file from profiles where user_id=$1", [user.id]);
  const s = await saveImage(user.id, "avatar", f, { max: 600 });
  await q("update profiles set avatar_file=$2 where user_id=$1", [user.id, s.id]);
  await dropFiles(user.id, [old?.avatar_file]);
  return { id: s.id };
});
/** Deletes the account, every row that belongs to it and every stored picture. */
export const DELETE = authed(async ({ req, user }) => {
  await limit(`delete:${user.id}`, 8, 900);
  const { password } = await body(req, z.object({ password: z.string().max(200) }));
  const u = await one<{ password_hash: string }>("select password_hash from users where id=$1", [user.id]);
  if (!(await checkPassword(password, u?.password_hash))) throw new HttpError(403, "That password is not right. Nothing was deleted.");
  await endSession();
  await q("delete from users where id=$1", [user.id]); forget(user.id); forgetCrowd();
  await dropUserFolder(user.id);
});
