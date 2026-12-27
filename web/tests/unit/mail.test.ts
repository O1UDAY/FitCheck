import { readFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import vm from "node:vm";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
const code = readFileSync(path.resolve("../tools/mail/Code.gs"), "utf8"), token = "A".repeat(43), URL_ = "https://script.google.com/macros/s/AKtest_1-2/exec";
/** Runs the Google script the way Google does, with a stand-in for Gmail. */
function script(quota = 5) {
  const sent: { to: string; subject: string; body: string }[] = [], ctx = vm.createContext({ MailApp: { getRemainingDailyQuota: () => quota, sendEmail: (m: typeof sent[0]) => { sent.push(m); } }, ContentService: { MimeType: { JSON: 1 }, createTextOutput: (t: string) => ({ setMimeType: () => t }) } });
  vm.runInContext(code, ctx); return { sent, post: (o: unknown) => { ctx.e = { postData: { contents: typeof o === "string" ? o : JSON.stringify(o) } }; return JSON.parse(vm.runInContext("doPost(e)", ctx)) as { ok: boolean; why?: string }; } };
}
beforeAll(() => { process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "mail-")); });
afterEach(() => { vi.unstubAllGlobals(); delete process.env.MAIL_SCRIPT_URL; });
it("the Gmail script writes only the two letters, to one address, with links to this site", () => {
  const s = script(); expect(s.post({ to: "friend@example.com", kind: "reset", token }).ok).toBe(true);
  expect(s.sent[0]).toMatchObject({ to: "friend@example.com", subject: "Reset your FitCheck password" }); expect(s.sent[0].body).toContain(`https://fitcheck-e1zl.onrender.com/reset?token=${token}`);
  for (const bad of [{ to: "a@example.com,b@example.com", kind: "reset", token }, { to: "a@example.com", kind: "constructor", token }, { to: "a@example.com", kind: "reset", token: "x https://evil.example " + token }, { to: "a@example.com", kind: "reset" }, "no json"]) expect(s.post(bad).ok).toBe(false);
  expect(s.sent).toHaveLength(1); expect(script(0).post({ to: "a@example.com", kind: "verify", token }).ok).toBe(false);
});
it("the site sends through the script and never claims a letter that was not sent", async () => {
  const { sendMail, mailConfigured } = await import("@/lib/server/mail"), { q } = await import("@/lib/server/db"), [u] = await q<{ id: string }>("insert into users(email,password_hash) values ('f@example.com','x') returning id"), user = { id: u.id, email: "f@example.com" };
  process.env.MAIL_SCRIPT_URL = "https://evil.example/exec"; expect(mailConfigured()).toBe(false); process.env.MAIL_SCRIPT_URL = URL_; expect(mailConfigured()).toBe(true);
  const s = script(); vi.stubGlobal("fetch", async (url: string, o: { body: string }) => { expect(url).toBe(URL_); return Response.json(s.post(o.body)); });
  expect(await sendMail(user, "reset", token)).toBe(true); expect(s.sent[0].to).toBe("f@example.com");
  const quiet = vi.spyOn(console, "error").mockImplementation(() => {}); vi.stubGlobal("fetch", async () => new Response("<html>Sign in</html>", { status: 200 })); expect(await sendMail(user, "reset", token)).toBe(false);
  expect(JSON.stringify(quiet.mock.calls)).not.toContain(token); expect(JSON.stringify(await q("select * from outbox"))).not.toContain(token); quiet.mockRestore();
}, 30000);
