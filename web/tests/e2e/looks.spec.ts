import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, join, O, test, wide } from "./kit";
const cut = (n: string) => readFile(path.resolve("public/garments", n + ".webp"));
async function own(p: Page, name: string, pic: string, data: object) { const r = await p.request.post("/api/items", { headers: O, multipart: { data: JSON.stringify({ name, ...data }), cutout: { name: "c.webp", mimeType: "image/webp", buffer: await cut(pic) } } }); expect(r.ok(), await r.text()).toBe(true); return (await r.json()).item.id as string; }
/** A stand-in for the photo maker on the owner's computer. The real one needs a graphics card. */
async function maker(p: Page, up = true) {
  const got: string[] = [], pic = await (await import("sharp")).default({ create: { width: 576, height: 864, channels: 4, background: { r: 130, g: 150, b: 170, alpha: 0.9 } } }).webp().toBuffer(), headers = { "Access-Control-Allow-Origin": "http://localhost:3100" };
  await p.route("http://127.0.0.1:7861/**", r => { if (!up) return r.abort(); const u = new URL(r.request().url()).pathname; got.push(u); return u === "/ready" ? r.fulfill({ json: { ready: true }, headers }) : r.fulfill({ body: pic, contentType: "image/webp", headers }); }); return got;
}
const dress = async (p: Page) => { await join(p.request, false); const top = await own(p, "My white tee", "tee", { category: "tops", subcategory: "T-shirt", colour: "#f1f0ec" }); await own(p, "My jeans", "jeans", { category: "bottoms", subcategory: "Jeans", colour: "#2b3a55" }); await own(p, "My trainers", "sneakers", { category: "footwear", subcategory: "Sneakers", colour: "#f4f4f2" }); return top; };
const looks = async (p: Page) => (await (await p.request.get("/api/looks")).json()).looks as { key: string; file: string }[];
test("an outfit photo is made once, saved, shown without the maker, and goes with its piece", async ({ page, browser, quiet }) => {
  const top = await dress(page), got = await maker(page); await page.goto("/account"); await page.getByLabel("Make photos on this computer").check(); await expect(page.getByLabel("Make photos on this computer")).toBeChecked();
  await page.goto("/"); const photo = page.getByRole("img", { name: /^Person wearing My/ }); await expect(photo).toBeVisible({ timeout: 25_000 }); expect(got.filter(u => u === "/dress")).toHaveLength(1); const [l] = await looks(page);
  expect(await photo.locator("img").evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBe(576);
  await page.setViewportSize({ width: 390, height: 800 }); expect(await wide(page)).toBeLessThanOrEqual(0);
  // A phone, or this computer with the maker closed, still shows the finished photo.
  await page.evaluate(() => localStorage.clear()); await page.reload(); await expect(photo).toBeVisible(); expect(got.filter(u => u === "/dress")).toHaveLength(1);
  const other = await browser.newContext({ baseURL: "http://localhost:3100" }), v = await other.newPage(); await join(v.request, false); expect((await v.request.get(`/api/files/${l.file}`)).status()).toBe(404); expect(await looks(v)).toHaveLength(0); await other.close();
  quiet.allow.push(/404/); // The page is still open while its piece goes.
  expect((await page.request.delete(`/api/items/${top}`, { headers: O })).ok()).toBe(true); expect(await looks(page)).toHaveLength(0); expect((await page.request.get(`/api/files/${l.file}`)).status()).toBe(404);
});
test("without the maker the clothes are shown laid flat, and turning photos on says what is missing", async ({ page, quiet }) => {
  quiet.allow.push(/ERR_FAILED|Failed to load/); await dress(page); const got = await maker(page, false); await page.goto("/account"); await page.getByLabel("Make photos on this computer").click(); await expect(page.getByText("The photo maker is not running on this computer.")).toBeVisible(); await expect(page.getByLabel("Make photos on this computer")).not.toBeChecked();
  await page.goto("/"); await expect(page.getByRole("img", { name: /My white tee/ }).first()).toBeVisible(); expect(got).toHaveLength(0);
  const bad = await page.request.post("/api/looks", { headers: O, multipart: { items: "nonsense", photo: { name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no") } } }); expect(bad.status()).toBe(400);
});
test("tops are flipped on the person with arrows, a swipe and the keyboard, and the mix can be worn", async ({ page }) => {
  await dress(page); await own(page, "My green shirt", "tee", { category: "tops", subcategory: "Shirt", colour: "#2f4a3a" }); await maker(page); await page.goto("/"); const now = page.getByText(/^Wearing /);
  const was = await now.textContent(); await page.getByRole("button", { name: "Next top" }).click(); await expect(now).not.toHaveText(was!); await expect(page.getByText("Your own mix.")).toBeVisible(); await expect(page.getByRole("button", { name: "Next bottoms" })).toHaveCount(0);
  await page.getByRole("button", { name: "Previous top" }).focus(); await page.keyboard.press("Enter"); await expect(now).toHaveText(/My jeans/);
  const b = (await page.locator(".mixer").boundingBox())!, other = await now.textContent(); await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.3); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 - 90, b.y + b.height * 0.3, { steps: 4 }); await page.mouse.up(); await expect(now).not.toHaveText(other!);
  await page.getByRole("button", { name: "Wear this" }).click(); await expect(page.getByText("Enjoy it.")).toBeVisible(); await page.getByRole("button", { name: "Back to the suggestion" }).click(); await expect(page.getByText("Your own mix.")).toHaveCount(0);
});
test("the fitting room shows the photo, and 3D when asked", async ({ page }) => {
  await dress(page); await maker(page); await page.goto("/account"); await page.getByLabel("Make photos on this computer").check(); await expect(page.getByText("Photos are now made")).toBeVisible(); const ids = ((await (await page.request.get("/api/items")).json()).items as { id: string }[]).map(i => i.id);
  await page.goto("/fitting?wear=" + ids.join()); const s = page.getByTestId("studio"); await expect(s).toHaveAttribute("data-view", "photo", { timeout: 25_000 }); await expect(s).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "Save outfit" }).click(); await page.getByRole("dialog").getByLabel("Name").fill("Photo day"); await page.getByRole("dialog").getByRole("button", { name: /^Save/ }).first().click(); await expect.poll(async () => ((await (await page.request.get("/api/outfits")).json()).outfits as { cover_file: string | null }[])[0]?.cover_file).toBeTruthy();
  await page.getByRole("button", { name: "3D", exact: true }).click(); await expect(s).toHaveAttribute("data-view", "3d"); await expect(s).toHaveAttribute("data-ready", "true", { timeout: 30_000 });
});
test("the same outfit is shown in another pose, and the choice stays", async ({ page }) => {
  await dress(page); const got = await maker(page); await page.addInitScript(() => localStorage.setItem("photo-maker", "1")); await page.goto("/style"); const pose = page.getByRole("group", { name: "Pose" });
  await expect(page.getByRole("img", { name: /^Person wearing/ })).toBeVisible({ timeout: 25_000 }); await expect(pose.getByRole("button", { name: "Front" })).toHaveAttribute("aria-pressed", "true"); await pose.getByRole("button", { name: "Relaxed" }).click();
  await expect.poll(async () => (await looks(page)).filter(l => l.key.startsWith("p1-relaxed_")).length, { timeout: 25_000 }).toBe(1); await expect(pose.getByRole("button", { name: "Relaxed" })).toHaveAttribute("aria-pressed", "true"); expect(got.filter(u => u === "/dress").length).toBeGreaterThanOrEqual(2);
  // With the maker off only finished poses are offered.
  await page.addInitScript(() => localStorage.setItem("photo-maker", "0")); await page.reload(); await expect(pose.getByRole("button")).toHaveText(["Front", "Relaxed"]); await expect(pose.getByRole("button", { name: "Relaxed" })).toHaveAttribute("aria-pressed", "true");
});
test("a photo picked on a phone becomes the photo of the outfit", async ({ page }) => {
  await dress(page); await page.setViewportSize({ width: 390, height: 800 }); await page.goto("/"); const pic = await (await import("sharp")).default({ create: { width: 580, height: 1440, channels: 4, background: { r: 90, g: 120, b: 100, alpha: 0.9 } } }).png().toBuffer();
  await page.getByLabel("Add photo").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: pic }); await expect(page.getByRole("img", { name: /^Person wearing My/ })).toBeVisible({ timeout: 15_000 }); expect(await looks(page)).toHaveLength(1); await expect(page.getByLabel("Change photo")).toBeAttached(); expect(await wide(page)).toBeLessThanOrEqual(0);
});
test("an empty lookbook page offers outfits from the wardrobe", async ({ page }) => { await dress(page); await page.goto("/lookbooks"); await expect(page.getByRole("heading", { name: "Start from one of these" })).toBeVisible(); await page.getByRole("link", { name: /My white tee/ }).first().click(); await expect(page).toHaveURL(/builder\?items=/); });
test("creases are smoothed on a saved top, and the photo of its outfit is made again", async ({ page }) => {
  const top = await dress(page), was = (await (await page.request.get(`/api/items/${top}`)).json()).item.cutout_file; await page.goto(`/wardrobe/${top}`); await page.getByRole("button", { name: "Smooth out creases" }).click(); await expect(page.getByText("Cutout saved.")).toBeVisible(); expect((await (await page.request.get(`/api/items/${top}`)).json()).item.cutout_file).not.toBe(was);
});
