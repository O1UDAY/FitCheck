// Plans a real trip for the saved login and photographs its three views: node tests/trip.mjs <outdir> <desktop|mobile> [tripId]
import { chromium } from "@playwright/test";
const [out, size, given] = process.argv.slice(2), b = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] }), base = process.env.BASE ?? "http://localhost:3000";
const c = await b.newContext({ storageState: `${out}/state.json`, baseURL: base, ...(size === "mobile" ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } }) }), p = await c.newPage(), errs = [];
p.on("console", m => ["error", "warning"].includes(m.type()) && errs.push(m.text().slice(0, 260))); p.on("pageerror", e => errs.push("PAGE " + e.message.slice(0, 260))); p.on("response", r => r.status() >= 400 && errs.push(`${r.status()} ${r.url()}`));
let id = given;
if (!id) {
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), q = async n => (await (await c.request.get(`/api/places?q=${n}`)).json()).places, [A, B] = [(await q("Manali")).find(x => /Himachal/.test(x.region)), (await q("Jaipur"))[0]], occ = Array.from({ length: 6 }, (_, i) => ({ id: `${day(4 + i)}-day`, date: day(4 + i), daypart: "day", activity: ["travel", "sightseeing", "hiking", "sightseeing", "relaxing", "sightseeing"][i], dress: null }));
  const r = await c.request.post("/api/trips", { headers: { Origin: base }, data: { name: "Hills and palaces", stops: [{ place: A, from: day(4), to: day(7) }, { place: B, from: day(7), to: day(9) }], occasions: [...occ, { id: `${day(8)}-evening`, date: day(8), daypart: "evening", activity: "dinner", dress: 4 }], bag: { kind: process.env.KIND ?? "suitcase", litres: 45, maxKg: 12 }, laundryEvery: 3, styles: [], colours: [], sensitivity: 0, mode: "balanced", mustCarry: [], exclude: [], extras: [{ name: "Wash bag", g: 700, l: 2 }], accepted: ["rain"], manual: {} } });
  const j = await r.json(); if (!r.ok()) throw new Error(JSON.stringify(j)); id = j.id; const t = Date.now(), pl = await c.request.post(`/api/trips/${id}/plan`, { headers: { Origin: base }, data: {} }), f = await pl.json(); console.log("plan", pl.status(), Date.now() - t, "ms", f.trip?.plan?.status ?? f.error, JSON.stringify(f.trip?.plan?.totals), (f.trip?.plan?.conflicts ?? []).map(x => x.title + ": " + x.detail).join(" | "), [...new Set((f.weather ?? []).map(w => w.source))].join());
}
console.log("trip", id); await p.goto(`/trips/${id}`); await p.locator("h1").waitFor(); await p.waitForTimeout(1200); await p.screenshot({ path: `${out}/trip-days-${size}.png` });
const tab = async n => { const x = p.getByRole("button", { name: n, exact: true }).or(p.getByRole("tab", { name: n, exact: true })).or(p.getByRole("radio", { name: n, exact: true })).first(); if (await x.count()) await x.click(); else throw new Error("no tab " + n); };
if (await p.getByText("Pack the bag").count()) {
  await tab("Pack the bag"); await p.waitForTimeout(3500); await p.screenshot({ path: `${out}/trip-bag0-${size}.png` });
  for (let i = 0; i < 40; i++) { const x = p.getByRole("button", { name: /^Pack (?!the bag)/ }).first(); if (!(await x.count())) break; await x.scrollIntoViewIfNeeded(); await x.click(); await p.waitForTimeout(60); }
  await p.getByTestId("bag").scrollIntoViewIfNeeded(); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/trip-bag1-${size}.png` });
  await p.getByRole("button", { name: /^Close the/ }).click(); await p.waitForTimeout(2000); await p.screenshot({ path: `${out}/trip-bag2-${size}.png` });
  await tab("Checklist"); await p.waitForTimeout(400); await p.screenshot({ path: `${out}/trip-list-${size}.png` });
}
console.log("overflow", (await p.evaluate(() => document.documentElement.scrollWidth)) - p.viewportSize().width); console.log(errs.length ? [...new Set(errs)].join("\n") : "no errors"); await b.close();
