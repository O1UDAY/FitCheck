import "server-only";
import { z, ZodError } from "zod";
import { currentUser, sha, type User } from "./auth";
import { q } from "./db";
import { fault } from "./faults";

export class HttpError extends Error { constructor(public status: number, message: string, public data?: object) { super(message); } }
export const notFound = (what = "That") => new HttpError(404, `${what} was not found.`);

/** Changes are accepted only from this site's own pages. */
function checkOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new HttpError(403, "This request did not come from the site.");
}
/** Two pictures of 15 MB or one 3D file of 25 MB, with some room. Larger requests are refused before they are read. */
const MAX_BODY = 40 * 1024 * 1024;
function checkSize(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) throw new HttpError(413, "That upload is too large. A picture can be up to 15 MB.");
  if (req.headers.has("transfer-encoding") && !req.headers.has("content-length")) throw new HttpError(411, "The size of this upload is not known, so it was refused.");
}
/** Text that PostgreSQL cannot store, such as a null character. */
const BAD_TEXT = new Set(["22021", "22P05"]);
type Ctx = { params: Promise<Record<string, string>> };
type Args = { req: Request; user: User; params: Record<string, string> };
const run = (fn: (req: Request, ctx: Ctx) => Promise<unknown>) => async (req: Request, ctx: Ctx) => {
  try {
    checkOrigin(req); checkSize(req);
    const r = await fn(req, ctx);
    return r instanceof Response ? r : Response.json(r ?? { ok: true });
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.message, ...e.data }, { status: e.status });
    if (e instanceof ZodError) return Response.json({ error: e.issues.map(i => `${i.path.join(" ") || "Request"}: ${i.message}`).join(". ") }, { status: 400 });
    if (BAD_TEXT.has((e as { code?: string })?.code ?? "")) return Response.json({ error: "The text holds a character that cannot be saved. Remove it and try again." }, { status: 400 });
    console.error(e); await fault(`${req.method} ${new URL(req.url).pathname}`, e instanceof Error ? e.message : String(e));
    return Response.json({ error: "Something went wrong on our side. Nothing was changed. Try again." }, { status: 500 });
  }
};
export const open = (fn: (a: { req: Request; params: Record<string, string> }) => Promise<unknown>) => run(async (req, ctx) => fn({ req, params: await ctx.params }));
export const authed = (fn: (a: Args) => Promise<unknown>) => run(async (req, ctx) => {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Log in to continue.");
  const params = await ctx.params;
  if (params?.id && !z.uuid().safeParse(params.id).success) throw notFound();
  return fn({ req, user, params });
});
export const body = async <T>(req: Request, schema: z.ZodType<T>) => schema.parse(await req.json().catch(() => { throw new HttpError(400, "The request was not valid JSON."); }));

export const form = (req: Request) => req.formData().catch(() => { throw new HttpError(400, "The upload did not arrive complete. Try again."); });
/** Stands for one visitor without storing the address. The last entry is the one added by the nearest proxy. Render sits behind Cloudflare, which sends the address in its own header. Without a proxy in front, a visitor can fake it. */
export const visitor = (req: Request) => sha((process.env.RENDER && req.headers.get("cf-connecting-ip")) || req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "unknown").slice(0, 24);
export async function limit(key: string, max: number, seconds: number) {
  const [r] = await q<{ hits: number }>(
    `insert into rate_limits(key,hits,reset_at) values ($1,1,now()+make_interval(secs=>$2))
     on conflict (key) do update set hits = case when rate_limits.reset_at<now() then 1 else rate_limits.hits+1 end,
       reset_at = case when rate_limits.reset_at<now() then now()+make_interval(secs=>$2) else rate_limits.reset_at end returning hits`, [key, seconds]);
  if (r.hits > max) throw new HttpError(429, "Too many attempts. Wait a few minutes and try again.");
}
