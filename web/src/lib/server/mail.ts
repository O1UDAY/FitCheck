import "server-only";
import { q } from "./db";
export const mailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.MAIL_FROM);
/** Never throws, so a mail outage cannot break a sign-up. Messages marked secret are not kept. Sends through Resend when configured. Otherwise the message stays in the local outbox and nothing is claimed as sent. */
export async function sendMail(user: { id: string; email: string }, subject: string, text: string, secret = false) {
  let sent = false;
  if (mailConfigured()) {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.MAIL_FROM, to: user.email, subject, text }), signal: AbortSignal.timeout(8000) }).catch(() => null);
    sent = !!r?.ok;
    if (!sent) console.error("Email was not sent:", r ? r.status : "the mail service did not answer");
  } else console.log(`[outbox] ${subject}\n${text}`);
  await q("insert into outbox(user_id,subject,body,sent) values ($1,$2,$3,$4)", [user.id, subject, sent || secret ? "" : text, sent]);
  return sent;
}
export const appUrl = () => (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");
