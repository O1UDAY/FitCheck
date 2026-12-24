// Screenshots of any routes. node tests/shot.mjs <out dir> <desktop|mobile> <theme> <route>...
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
const [out, size, theme, ...list] = process.argv.slice(2), routes = list.map(r => r === "home" ? "/" : "/" + r), B = process.env.BASE || "http://localhost:3000", state = `${out}/state.json`;
const b = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu"] });
const ctx = await b.newContext({ viewport: size === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 900 }, hasTouch: size === "mobile", isMobile: size === "mobile", storageState: existsSync(state) ? state : undefined });
if (!existsSync(state)) { const r = await ctx.request.post(B + "/api/auth/signup", { data: { email: `shot${Date.now()}@example.test`, password: "shots-only-pass-1", name: "Sam" }, headers: { Origin: B } }); if (!r.ok()) throw new Error(await r.text()); await ctx.request.post(B + "/api/samples", { headers: { Origin: B } }); await ctx.storageState({ path: state }); }
await ctx.request.patch(B + "/api/profile", { data: { theme }, headers: { Origin: B } });
const p = await ctx.newPage(), bad = []; p.on("console", m => m.type() === "error" && bad.push(m.text().slice(0, 300))); p.on("pageerror", e => bad.push("PAGE " + e.message.slice(0, 300))); p.on("response", r => r.status() >= 400 && bad.push(r.status() + " " + r.url()));
for (const r of routes) {
  await p.goto(B + r, { waitUntil: "load" }); await p.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(Number(process.env.WAIT || 600));
  const wide = (await p.evaluate(() => document.documentElement.scrollWidth)) - p.viewportSize().width, n = `${size}-${theme}${r.replace(/[^a-z0-9]+/gi, "_").slice(0, 40)}`;
  await p.screenshot({ path: `${out}/${n}.png`, fullPage: !!process.env.FULL }); console.log(n, wide > 0 ? `OVERFLOW ${wide}px` : "ok", bad.splice(0).join(" | "));
}
await b.close();
