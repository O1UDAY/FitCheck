// Photographs the 3D closet: node tests/closet.mjs <outdir> <desktop|mobile>
import { chromium } from "@playwright/test";
const [out, size] = process.argv.slice(2), b = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] }), m = size === "mobile", errs = [];
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, c = await b.newContext({ storageState: `${out}/state.json`, baseURL: process.env.BASE ?? "http://localhost:3000", ...(m ? phone : { viewport: { width: 1440, height: 900 } }) }), p = await c.newPage();
p.on("console", x => ["error", "warning"].includes(x.type()) && errs.push(x.text().slice(0, 260))); p.on("pageerror", e => errs.push("PAGE " + e.message.slice(0, 260))); p.on("response", r => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`));
const t = Date.now(); await p.goto("/closet"); await p.locator("[data-testid=closet][data-ready=true]").waitFor({ timeout: 40000 }); console.log("ready", Date.now() - t, "ms");
const snap = async n => { await p.waitForTimeout(2000); await p.screenshot({ path: `${out}/closet-${n}-${size}.png` }); }, go = async n => p.getByText(n, { exact: true }).first().click();
await snap("room"); for (const [n, k] of [["Clothes rail", "rail"], ["Shelves", "shelves"], ["Accessory drawer", "drawer"]]) { await go(n); await snap(k); }
await go("Clothes rail"); await p.getByRole("button", { name: "Navy blazer" }).click(); await snap("held"); await go("Put on the form"); await go("Clothes rail"); await p.getByRole("button", { name: /Charcoal|Grey.*trousers/i }).first().click(); await go("Put on the form"); await go("Evening"); await snap("form");
console.log("overflow", (await p.evaluate(() => document.documentElement.scrollWidth)) - p.viewportSize().width, errs.length ? [...new Set(errs)].join("\n") : "no errors"); await b.close();
