import "server-only";
import { one, q } from "./db";
/** Addresses, ids and anything that looks like an email are taken out before an error is kept. */
export const clean = (s: string) => s.replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]").replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, "[id]").replace(/https?:\/\/[^\s)]+/g, u => { try { return new URL(u).pathname; } catch { return "[link]"; } }).replace(/[\w-]{24,}/g, "[code]").slice(0, 300);
/** Counts an error. The first time a new one appears, its message goes to ALERT_EMAIL if email is set up. Never throws. */
export async function fault(place: string, message: string) {
  try {
    await q("delete from faults where last_at<now()-interval '30 days'");
    const r = await one<{ hits: number }>("insert into faults(place,message) values ($1,$2) on conflict (place,message) do update set hits=faults.hits+1,last_at=now() returning hits", [clean(place), clean(message)]), to = process.env.ALERT_EMAIL;
    if (r?.hits !== 1 || !to || !process.env.RESEND_API_KEY || !process.env.MAIL_FROM) return;
    if (((await one<{ n: number }>("select count(*)::int as n from faults where first_at>now()-interval '1 hour'"))?.n ?? 0) > 10) return;
    await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject: "A new error on your wardrobe site", text: `${clean(place)}\n${clean(message)}` }), signal: AbortSignal.timeout(8000) });
  } catch { /* recording a fault must never cause another */ }
}
