import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { one, q } from "./db";
import { appUrl } from "./mail";

export type User = { id: string; email: string; verified: boolean; name: string; theme: string };
const kdf = promisify(scrypt) as (p: string, s: Buffer, n: number, o: object) => Promise<Buffer>;
const OPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export async function hashPassword(p: string) { const s = randomBytes(16); return `${s.toString("hex")}:${(await kdf(p, s, 32, OPT)).toString("hex")}`; }
export async function checkPassword(p: string, stored?: string) {
  const [s, h] = (stored ?? `${"00".repeat(16)}:${"00".repeat(32)}`).split(":");
  return timingSafeEqual(await kdf(p, Buffer.from(s, "hex"), 32, OPT), Buffer.from(h, "hex")) && !!stored;
}
/** Who a session belongs to, remembered for a short time. One page asks for dozens of pictures, and each of them would otherwise ask the database again. This server is the only one, so a change is seen at once through forget(). */
const seen = ((globalThis as unknown as { __seen?: { at: Map<string, { user: User; until: number }>; turn: number } }).__seen ??= { at: new Map(), turn: 0 }), KEEP = 20_000;
export function forget(userId: string) { seen.turn++; for (const [k, v] of seen.at) if (v.user.id === userId) seen.at.delete(k); }
let swept = 0;
/** Clears what has expired, at most once an hour, without making anybody wait. */
function sweep() {
  if (Date.now() - swept < 36e5) return; swept = Date.now();
  void (async () => { for (const old of ["sessions where expires_at<now()", "email_tokens where expires_at<now()", "rate_limits where reset_at<now()", "outbox where created_at<now()-interval '30 days'", "weather_cache where fetched_at<now()-interval '90 days'"]) await q(`delete from ${old}`); })().catch(e => { swept = 0; console.error("Clearing old rows failed:", e instanceof Error ? e.message : e); });
}
const DAYS = 30, COOKIE = "session";
export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  sweep();
  await q("insert into sessions(token_hash,user_id,expires_at) values ($1,$2,now()+make_interval(days=>$3))", [sha(token), userId, DAYS]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: DAYS * 86400, secure: appUrl().startsWith("https:") });
}
export async function endSession() {
  const c = await cookies(), t = c.get(COOKIE)?.value;
  if (t) { seen.turn++; seen.at.delete(sha(t)); await q("delete from sessions where token_hash=$1", [sha(t)]); }
  c.delete(COOKIE);
}
export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const key = sha(t), had = seen.at.get(key); if (had && had.until > Date.now()) return had.user;
  const turn = seen.turn, user = (await one<User>(`select u.id,u.email,u.email_verified_at is not null as verified,p.display_name as name,p.theme from sessions s join users u on u.id=s.user_id join profiles p on p.user_id=u.id where s.token_hash=$1 and s.expires_at>now()`, [key])) ?? null;
  // Something was forgotten while this was read, so the answer may be old already.
  if (user && turn === seen.turn) { if (seen.at.size > 2000) seen.at.clear(); seen.at.set(key, { user, until: Date.now() + KEEP }); } else seen.at.delete(key);
  return user;
}
export async function requireUser() { return (await currentUser()) ?? redirect("/login"); }

export async function emailToken(userId: string, kind: "verify" | "reset") {
  const token = randomBytes(32).toString("base64url");
  await q("delete from email_tokens where user_id=$1 and kind=$2", [userId, kind]);
  await q("insert into email_tokens(token_hash,user_id,kind,expires_at) values ($1,$2,$3,now()+make_interval(hours=>$4))", [sha(token), userId, kind, kind === "reset" ? 1 : 48]);
  return token;
}
export async function useToken(token: string, kind: "verify" | "reset") {
  return (await one<{ user_id: string }>("delete from email_tokens where token_hash=$1 and kind=$2 and expires_at>now() returning user_id", [sha(token), kind]))?.user_id;
}
