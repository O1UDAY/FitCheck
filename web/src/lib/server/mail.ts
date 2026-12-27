import "server-only";
import { q } from "./db";
export type Letter = "verify" | "reset";
export const appUrl = () => (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");
const TEXT: Record<Letter, [string, string]> = {
  verify: ["Confirm your FitCheck email", "Open this link to confirm your address. It works for 48 hours."],
  reset: ["Reset your FitCheck password", "Open this link to choose a new password. It works for one hour. If you did not ask for this, ignore this email."],
};
/** The address of the owner's own Google script, tools/mail/Code.gs, which sends from their Gmail. Render's free plan blocks the ports that ordinary email uses, so the message goes over the web. */
const script = () => { const u = process.env.MAIL_SCRIPT_URL?.trim(); return u && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(u) ? u : null; };
const resend = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
export const mailConfigured = () => !!script() || resend();
/** Sends one of the two letters. The script only gets the kind and the code, and writes the text itself, so it can never send anything else. */
async function deliver(to: string, kind: Letter, token: string, subject: string, text: string) {
  const url = script();
  if (url) { const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, kind, token }), signal: AbortSignal.timeout(25_000) }), j = await r.json().catch(() => null) as { ok?: boolean; why?: string } | null; if (!j?.ok) throw new Error(j?.why ?? `the script answered ${r.status}`); return; }
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`the mail service answered ${r.status}`);
}
/** Never throws, so a mail outage cannot break a sign-up. Reset links are never kept. Without a way to send, the message stays in the local outbox and nothing is claimed as sent. */
export async function sendMail(user: { id: string; email: string }, kind: Letter, token: string) {
  const [subject, line] = TEXT[kind], text = `${line}\n\n${appUrl()}/${kind}?token=${token}`; let sent = false;
  if (mailConfigured()) sent = await deliver(user.email, kind, token, subject, text).then(() => true, e => { console.error("Email was not sent:", e instanceof Error ? e.message : "unknown reason"); return false; });
  else console.log(`[outbox] ${subject}\n${text}`);
  await q("insert into outbox(user_id,subject,body,sent) values ($1,$2,$3,$4)", [user.id, subject, sent || kind === "reset" ? "" : text, sent]);
  return sent;
}
