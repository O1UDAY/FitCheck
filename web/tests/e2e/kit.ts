import { expect, test as base, type APIRequestContext, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
export const O = { Origin: "http://localhost:3100" }, PASS = "test-only-pass-1";
let n = 0;
export const mail = () => `t${Date.now()}-${process.pid}-${n++}@example.test`;
export async function join(r: APIRequestContext, samples = true) { const email = mail(); expect((await r.post("/api/auth/signup", { headers: O, data: { email, password: PASS, name: "Test" } })).ok()).toBe(true); if (samples) expect((await r.post("/api/samples", { headers: O })).ok()).toBe(true); return email; }
/** A page whose console errors and failed requests end the test, unless the test expects them. */
export const test = base.extend<{ quiet: { allow: RegExp[] } }>({ quiet: [async ({ page }, use) => { const bad: string[] = [], q = { allow: [/^INFO: /] as RegExp[] }; page.on("console", m => m.type() === "error" && bad.push(m.text())); page.on("pageerror", e => bad.push("page error: " + e.message)); page.on("response", r => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`)); await use(q); expect(bad.filter(b => !q.allow.some(a => a.test(b)))).toEqual([]); }, { auto: true }] });
export { expect };
export const items = async (p: Page) => (await (await p.request.get("/api/items")).json()).items as { id: string; name: string; sample_key: string | null; subcategory: string; laundry: string }[];
export const idOf = async (p: Page, ...k: string[]) => { const l = await items(p); return k.map(x => l.find(i => i.sample_key === x)!.id); };
const G = path.resolve("public/garments");
/** A photo-like picture: a garment on an uneven wall with noise, saved as JPEG so it has no transparency. */
export async function garmentPhoto(name = "hoodie", w = 1200, h = 1500) {
  const g = await sharp(path.join(G, name + ".webp")).resize(Math.round(w * 0.6), Math.round(h * 0.6), { fit: "inside" }).toBuffer(), m = await sharp(g).metadata(), wall = Buffer.from(`<svg width="${w}" height="${h}"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#d9d4cb"/><stop offset="1" stop-color="#b7b1a6"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#a)"/></svg>`);
  return sharp(wall).composite([{ input: g, left: Math.round((w - m.width!) / 2), top: Math.round((h - m.height!) / 2) }]).jpeg({ quality: 88 }).toBuffer();
}
export const PEOPLE = process.env.PEOPLE_DIR ?? "", hasPeople = !!PEOPLE && existsSync(path.join(PEOPLE, "a.jpg")), person = (f = "a") => path.join(PEOPLE, f + ".jpg");
export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(from.x + 14, from.y + 3, { steps: 3 }); await page.mouse.move(to.x, to.y, { steps: 10 }); await page.mouse.up(); }
export const mid = async (l: import("@playwright/test").Locator) => { await l.scrollIntoViewIfNeeded(); const b = (await l.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
/** Compared with the size the test asked for: a phone browser grows innerWidth to fit content, which would hide the problem. */
export const wide = async (p: Page) => (await p.evaluate(() => document.documentElement.scrollWidth)) - p.viewportSize()!.width;
export const day = (k: number) => new Date(Date.now() + k * 864e5).toISOString().slice(0, 10);
export const PLACES = { delhi: { name: "New Delhi", region: "Delhi", country: "India", lat: 28.6358, lon: 77.2245, elevation: 214, timezone: "Asia/Kolkata" }, goa: { name: "Panaji", region: "Goa", country: "India", lat: 15.49574, lon: 73.82624, elevation: 7, timezone: "Asia/Kolkata" } };
export const tripInput = (o: Record<string, unknown> = {}, days = 3, from = 3) => { const ds = Array.from({ length: days }, (_, i) => day(from + i)); return { name: "Test trip", stops: [{ place: PLACES.delhi, from: ds[0], to: ds.at(-1) }], occasions: ds.map(d => ({ id: `${d}-day`, date: d, daypart: "day", activity: "sightseeing", dress: null })), bag: { kind: "suitcase", litres: 40, maxKg: 10 }, laundryEvery: null, styles: [], colours: [], sensitivity: 0, mode: "balanced", mustCarry: [], exclude: [], extras: [], accepted: [], manual: Object.fromEntries(ds.map(d => [d, { max: 24, min: 16, rain: false }])), ...o }; };
export async function makeTrip(p: Page, input: object) { const r = await p.request.post("/api/trips", { headers: O, data: input }), j = await r.json(); expect(r.ok(), JSON.stringify(j)).toBe(true); const f = await p.request.post(`/api/trips/${j.id}/plan`, { headers: O, data: {}, /* Several tests plan at once on one server, so they wait for each other. Speed has its own tests. */ timeout: 40_000 }), full = await f.json(); expect(f.ok(), JSON.stringify(full).slice(0, 300)).toBe(true); return { id: j.id as string, full }; }
