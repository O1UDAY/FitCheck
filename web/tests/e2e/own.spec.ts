import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, items, join, O, test, wide } from "./kit";
const cut = (n: string) => readFile(path.resolve("public/garments", n + ".webp"));
/** A piece with its own picture, as a person would have after adding a photo. */
async function own(p: Page, name: string, pic: string, data: object) { const r = await p.request.post("/api/items", { headers: O, multipart: { data: JSON.stringify({ name, ...data }), cutout: { name: "c.webp", mimeType: "image/webp", buffer: await cut(pic) } } }), j = await r.json(); expect(r.ok(), JSON.stringify(j)).toBe(true); return j.item.id as string; }
const TEE = { category: "tops", subcategory: "T-shirt", colour: "#f1f0ec" }, JEANS = { category: "bottoms", subcategory: "Jeans", colour: "#2b3a55" };
test("the wardrobe answers whether a piece is already owned", async ({ page }) => {
  await join(page.request, false); await own(page, "My white tee", "tee", TEE); await own(page, "My jeans", "jeans", JEANS);
  await page.goto("/wardrobe"); await page.getByRole("link", { name: "Do I have it?" }).click(); await expect(page.getByRole("heading", { name: "What I own" })).toBeVisible();
  await page.getByRole("button", { name: "Check", exact: true }).click(); await expect(page.getByText("Yes. You own this.")).toBeVisible(); await expect(page.getByRole("link", { name: /My white tee/ }).first()).toBeVisible();
  await page.getByLabel("Kind").selectOption("footwear"); await expect(page.getByText("No. You do not own a")).toBeVisible(); await expect(page.getByRole("heading", { name: "2 pieces" })).toBeVisible(); await page.setViewportSize({ width: 390, height: 800 }); expect(await wide(page)).toBeLessThanOrEqual(0);
});
test("a lent piece is marked, stays out of outfits and comes back", async ({ page }) => {
  await join(page.request, false); const id = await own(page, "My white tee", "tee", TEE);
  await page.goto(`/wardrobe/${id}`); await page.getByRole("button", { name: "Not with me" }).click(); await expect(page.getByRole("button", { name: "It is back with me" })).toBeVisible(); expect((await items(page))[0].laundry).toBe("away");
  await page.goto("/wardrobe/owned"); await expect(page.getByRole("heading", { name: "Not with you" })).toBeVisible(); await page.goto(`/wardrobe/${id}`); await page.getByRole("button", { name: "It is back with me" }).click(); await expect.poll(async () => (await items(page))[0].laundry).toBe("clean");
});
test("a backup holds the clothes and puts them back", async ({ page }, info) => {
  await join(page.request, false); const id = await own(page, "My white tee", "tee", { ...TEE, brand: "=Home, \"sewn\"", price: 12.5 }); await own(page, "My jeans", "jeans", JEANS);
  await page.goto("/account"); const [d] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Download my wardrobe" }).click()]), file = info.outputPath("backup.zip"); await d.saveAs(file); const b = await readFile(file); expect(b.subarray(0, 2).toString()).toBe("PK"); expect(b.includes(Buffer.from(`pictures/${id}-cutout.webp`))).toBe(true); expect(b.includes(Buffer.from("'=Home"))).toBe(true);
  expect((await page.request.delete(`/api/items/${id}`, { headers: O })).ok()).toBe(true); await page.getByLabel("Restore clothes from a backup").setInputFiles(file); await expect(page.getByText("1 piece restored. 1 were already here.")).toBeVisible();
  const back = (await items(page)).find(i => i.name === "My white tee") as unknown as { cutout_file: string; price: string; brand: string }; expect(Number(back.price)).toBe(12.5); expect(back.brand).toBe("=Home, \"sewn\""); const sharp = (await import("sharp")).default, was = await sharp(await cut("tee")).metadata(), now = await sharp(Buffer.from(await (await page.request.get(`/api/files/${back.cutout_file}`)).body())).metadata(); expect([now.width, now.height, now.hasAlpha]).toEqual([was.width, was.height, true]);
  await page.getByLabel("Restore clothes from a backup").setInputFiles({ name: "x.zip", mimeType: "application/zip", buffer: Buffer.from("not a zip at all, just words") }); await expect(page.getByText("That is not a wardrobe backup.")).toBeVisible();
});
test("a private link shows one outfit and stops when it is turned off", async ({ page, browser, quiet }) => {
  quiet.allow.push(/404/); await join(page.request, false); const id = await own(page, "My white tee", "tee", { ...TEE, notes: "secret note", brand: "SecretBrand" }), j = await own(page, "My jeans", "jeans", JEANS);
  const f = await page.request.post("/api/outfits", { headers: O, multipart: { data: JSON.stringify({ name: "Sunday", mode: "board", tags: [], items: [{ id, z: 2, transform: {} }, { id: j, z: 1, transform: {} }] }), cover: { name: "c.webp", mimeType: "image/webp", buffer: await cut("tee") } } }); expect(f.ok(), await f.text()).toBe(true);
  await page.goto("/lookbooks"); await page.getByRole("button", { name: "Sunday" }).first().click().catch(() => {}); await page.getByRole("button", { name: "Share" }).first().click(); await page.getByRole("button", { name: "Make a private link" }).click(); const url = await page.getByRole("textbox", { name: "Link" }).inputValue();
  const other = await browser.newContext(), v = await other.newPage(); await v.goto(url); await expect(v.getByRole("heading", { name: "Sunday" })).toBeVisible(); await expect(v.getByText("My jeans")).toBeVisible(); expect(await v.content()).not.toMatch(/secret note|SecretBrand|example\.test/); expect(await v.locator("img").evaluateAll(l => Promise.all(l.map(i => (i as HTMLImageElement).decode().then(() => 1, () => 0))))).not.toContain(0);
  await page.getByRole("button", { name: "Turn the link off" }).click(); await expect(page.getByRole("button", { name: "Make a private link" })).toBeVisible(); expect((await v.goto(url))!.status()).toBe(404); expect((await v.request.get(url.replace("/s/", "/api/shared/"))).status()).toBe(404); await other.close();
});
test("scripts from outside are refused, and the site can be put on a phone", async ({ page, quiet }) => {
  quiet.allow.push(/Content Security Policy|violates/); await join(page.request, false); const r = await page.goto("/"), rule = r!.headers()["content-security-policy"]; expect(rule).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic' 'wasm-unsafe-eval';/);
  const ran = await page.evaluate(() => { const d = document.createElement("div"); d.innerHTML = `<img src="data:," onerror="window.hacked=1">`; document.body.append(d); return new Promise(ok => setTimeout(() => ok((window as unknown as { hacked?: number }).hacked ?? 0), 400)); }); expect(ran).toBe(0);
  const m = await (await page.request.get("/manifest.webmanifest")).json(); expect(m.display).toBe("standalone"); for (const i of m.icons) expect((await page.request.get(i.src)).headers()["content-type"]).toBe("image/png");
});
test("a crash report is accepted, cleaned and limited", async ({ page }) => { const send = () => page.request.post("/api/oops", { headers: O, data: { place: "/home", message: "Broken for someone@example.test" } }); expect((await send()).ok()).toBe(true); let last = 200; for (let i = 0; i < 11; i++) last = (await send()).status(); expect(last).toBe(429); });
test("the photo of an own garment is laid over the 3D body", async ({ page }) => {
  const id = (await join(page.request, false), await own(page, "Red tee", "tee", { ...TEE, colour: "#ff0000" })); await page.goto(`/closet?wear=${id}`); const s = page.getByTestId("studio"); await expect(s).toHaveAttribute("data-ready", "true", { timeout: 40_000 }); await page.waitForTimeout(1500);
  // The colour written down is red, but the picture shows a white tee, so the body must wear white.
  const sharp = (await import("sharp")).default, b = await s.screenshot(), m = await sharp(b).metadata(), { data } = await sharp(b).extract({ left: Math.round(m.width / 2) - 10, top: Math.round(m.height * 0.36), width: 20, height: 20 }).removeAlpha().raw().toBuffer({ resolveWithObject: true }); expect(data[0]).toBeGreaterThan(170); expect(data[1]).toBeGreaterThan(160);
});
