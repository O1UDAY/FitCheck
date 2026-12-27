import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "@playwright/test";
import sharp from "sharp";
import { drag, expect, join, makeTrip, mid, O, test, tripInput, wide } from "./kit";
type Got = { id: string; name: string; original_file: string | null; cutout_file: string | null; back_file: string | null; studio: { cut: { box: number[] } | null } | null };
const cut = (n: string) => readFile(path.resolve("public/garments", n + ".webp")), list = async (p: Page) => (await (await p.request.get("/api/items")).json()).items as Got[];
async function piece(p: Page, name: string, pic: string, category: "tops" | "bottoms" | "footwear" | "accessories", subcategory: string, colour = "#555555") { const r = await p.request.post("/api/items", { headers: O, multipart: { data: JSON.stringify({ name, category, subcategory, colour }), cutout: { name: "c.webp", mimeType: "image/webp", buffer: await cut(pic) } } }); expect(r.ok(), await r.text()).toBe(true); return (await r.json()).item.id as string; }
const canvas = (p: Page) => p.getByRole("group", { name: "Board" }), on = (p: Page, n: string) => canvas(p).getByRole("button", { name: new RegExp("^" + n) }), count = (p: Page) => canvas(p).getByRole("button", { name: /Arrow keys move/ });
const basics = async (p: Page) => ({ tee: await piece(p, "Tee", "tee", "tops", "T-shirt", "#f0f0f0"), knit: await piece(p, "Knit", "knit", "tops", "Sweater"), jeans: await piece(p, "Jeans", "jeans", "bottoms", "Jeans", "#2b3a55"), shoes: await piece(p, "Trainers", "sneakers", "footwear", "Sneakers", "#f4f4f2") });

test("an outfit lies on the canvas piece by piece, and stays that way after saving", async ({ page }) => {
  await join(page.request, false); const i = await basics(page), asked: string[] = []; page.on("request", r => asked.push(new URL(r.url()).pathname));
  await page.goto(`/builder?items=${[i.knit, i.jeans, i.shoes].join()}`); await expect(count(page)).toHaveCount(3); await expect(page.getByRole("button", { name: "Try on" })).toHaveCount(0);
  // Each piece is whole and inside the canvas, and they lie beside each other.
  const b = (await canvas(page).boundingBox())!, box = async (n: string) => (await on(page, n).boundingBox())!; for (const n of ["Knit", "Jeans", "Trainers"]) { const o = await box(n); expect(o.x).toBeGreaterThanOrEqual(b.x - 1); expect(o.y).toBeGreaterThanOrEqual(b.y - 1); expect(o.x + o.width).toBeLessThanOrEqual(b.x + b.width + 1); expect(o.y + o.height).toBeLessThanOrEqual(b.y + b.height + 1); }
  // The canvas and its buttons fit on a low laptop screen.
  await page.setViewportSize({ width: 1440, height: 695 }); await page.evaluate(() => scrollTo(0, 0)); await expect(page.getByRole("button", { name: "Save outfit" })).toBeInViewport({ ratio: 1 }); await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(200); Object.assign(b, await canvas(page).boundingBox());
  const k = await box("Knit"), s = await box("Trainers"), j = await box("Jeans"); expect(k.y + k.height / 2).toBeLessThan(j.y + j.height / 2); expect(s.x + s.width / 2).toBeLessThan(j.x + j.width / 2);
  await drag(page, await mid(on(page, "Trainers")), { x: b.x + b.width * 0.3, y: b.y + b.height * 0.7 }); const was = await on(page, "Trainers").getAttribute("style");
  await page.getByRole("button", { name: "Save outfit" }).click(); await page.getByRole("dialog").getByLabel("Name").fill("Flat"); await page.getByRole("dialog").getByRole("button", { name: "Save outfit" }).click(); await expect(page.getByText("Outfit saved.")).toBeVisible(); await expect(page).toHaveURL(/outfit=/);
  await page.reload(); await expect(count(page)).toHaveCount(3); const left = (t: string | null) => parseFloat(t!.split("left:")[1]); expect(left(await on(page, "Trainers").getAttribute("style"))).toBeCloseTo(left(was), 1);
  expect(asked.filter(u => /^\/(ort|models|mediapipe|body|people)\/|tryon|looks|api\/studio/.test(u))).toEqual([]);
});
test("the arrows show whole outfits, and the canvas can be cleared and brought back", async ({ page }) => {
  await join(page.request, false); await basics(page); await page.goto("/builder"); await expect(count(page)).toHaveCount(0); const names = async () => (await count(page).evaluateAll(l => l.map(e => e.getAttribute("aria-label")!.split(".")[0]))).sort().join();
  await page.getByRole("button", { name: "Next outfit" }).click(); await expect(on(page, "Jeans")).toBeVisible(); await expect(on(page, "Trainers")).toBeVisible(); const one = await names(); await page.getByRole("button", { name: "Next outfit" }).click(); await expect.poll(names).not.toBe(one); await page.getByRole("button", { name: "Previous outfit" }).click(); await expect.poll(names).toBe(one);
  await page.getByRole("button", { name: "Clear the canvas" }).click(); await expect(count(page)).toHaveCount(0); await page.getByRole("button", { name: "Undo", exact: true }).click(); await expect.poll(names).toBe(one);
});
test("an outfit saved by the earlier try-on view still opens", async ({ page }) => {
  await join(page.request, false); const i = await basics(page), r = await page.request.post("/api/outfits", { headers: O, multipart: { data: JSON.stringify({ name: "Old", mode: "fitting", items: [i.shoes, i.jeans, i.tee].map((id, z) => ({ id, z, transform: { studio: true } })) }) } }); expect(r.ok(), await r.text()).toBe(true);
  await page.goto(`/builder?outfit=${(await r.json()).outfit.id}`); await expect(count(page)).toHaveCount(3); await expect(on(page, "Tee")).toBeInViewport();
});
test("a garment is cut out by hand, the photo stays, and the cut can be opened again", async ({ page }) => {
  await join(page.request, false); const w = 900, h = 1100, shirt = await sharp(await cut("tee")).resize(560, 700, { fit: "inside" }).toBuffer(), m = await sharp(shirt).metadata(), photo = await sharp({ create: { width: w, height: h, channels: 3, background: "#3f7d5a" } }).composite([{ input: shirt, left: 170, top: 180 }]).jpeg({ quality: 95 }).toBuffer();
  const r = await page.request.post("/api/items", { headers: O, multipart: { data: JSON.stringify({ name: "White tee", category: "tops", subcategory: "T-shirt", colour: "#f0f0f0" }), original: { name: "a.jpg", mimeType: "image/jpeg", buffer: photo } } }); expect(r.ok(), await r.text()).toBe(true); const id = (await r.json()).item.id as string, was = (await list(page))[0].original_file;
  await page.goto(`/wardrobe/${id}/prepare`); const c = page.getByLabel("Garment photo. What will be removed looks faint"); await expect(c).toBeVisible(); await page.getByLabel("How different the colour may be").fill("30"); const b = (await c.boundingBox())!, at = (x: number, y: number) => ({ x: b.x + b.width * x, y: b.y + b.height * y });
  await page.mouse.click(at(0.05, 0.05).x, at(0.05, 0.05).y); await page.getByRole("button", { name: "Erase", exact: true }).click(); await drag(page, at(0.4, 0.5), at(0.6, 0.5)); await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Outline", exact: true }).click(); for (const [x, y] of [[0.02, 0.02], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98]]) await page.mouse.click(at(x, y).x, at(x, y).y); await page.getByRole("button", { name: "Keep only the inside" }).click();
  await page.getByRole("button", { name: "Save cutout" }).click(); await expect(page.getByText("Saved. Your photo is unchanged.")).toBeVisible(); await expect(page).toHaveURL(new RegExp(`/wardrobe/${id}$`)); const [i] = await list(page); expect(i.original_file).toBe(was); expect(i.studio!.cut).toBeTruthy();
  const out = await sharp(Buffer.from(await (await page.request.get(`/api/files/${i.cutout_file}`)).body())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), px = (x: number, y: number) => [...out.data.subarray((Math.round(y * out.info.height) * out.info.width + Math.round(x * out.info.width)) * 4).subarray(0, 4)]; expect(out.info.width).toBeLessThan(m.width! * 1.12); expect(px(0.01, 0.98)[3]).toBeLessThan(20); const chest = px(0.5, 0.5); expect(chest[3]).toBe(255); expect(Math.min(...chest.slice(0, 3))).toBeGreaterThan(170);
  await page.getByRole("link", { name: "Fix the cutout" }).click(); await expect(c).toBeVisible();
  // The back is a picture of its own.
  await page.getByRole("button", { name: "Back", exact: true }).click(); await page.getByLabel("Choose a photo").setInputFiles({ name: "b.jpg", mimeType: "image/jpeg", buffer: photo }); await expect(c).toBeVisible(); const q = (await c.boundingBox())!; await page.getByRole("button", { name: "Clear background" }).click(); await page.mouse.click(q.x + 8, q.y + 8); await page.getByRole("button", { name: "Save the back" }).click(); await expect(page.getByText("The back is saved.")).toBeVisible(); const [j] = await list(page); expect(j.back_file).toBeTruthy(); expect(j.cutout_file).toBe(i.cutout_file);
});
test("the outfit of an itinerary opens on the canvas with exactly its pieces", async ({ page }) => {
  await join(page.request, false); await basics(page); const t = await makeTrip(page, tripInput({}, 1)); await page.goto(`/trips/${t.id}`); const link = page.getByRole("link", { name: "Arrange on canvas" }).first(); await expect(link).toBeVisible({ timeout: 20_000 }); const ids = new URL((await link.getAttribute("href"))!, "http://x").searchParams.get("items")!.split(","), all = await list(page);
  await link.click(); await expect(page).toHaveURL(/builder\?items=/); await expect(count(page)).toHaveCount(ids.length); for (const id of ids) await expect(on(page, all.find(i => i.id === id)!.name)).toBeVisible();
});
test("the canvas and the cutout editor work on a phone", async ({ page }) => {
  await join(page.request, false); const { knit } = await basics(page); await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/builder"); await page.getByRole("button", { name: "Knit", exact: true }).click(); await expect(on(page, "Knit")).toBeVisible(); await page.getByRole("button", { name: "Next outfit" }).click(); await expect(on(page, "Jeans")).toBeVisible(); expect(await wide(page)).toBeLessThanOrEqual(0);
  await page.goto(`/wardrobe/${knit}/prepare`); await page.getByRole("button", { name: "Zoom in" }).click(); await page.getByRole("button", { name: "Move view" }).click(); expect(await wide(page)).toBeLessThanOrEqual(0);
});
