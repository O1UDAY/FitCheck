import { expect, garmentPhoto, items, join, O, test } from "./kit";
const pic = async () => ({ name: "photo.jpg", mimeType: "image/jpeg", buffer: await garmentPhoto("hoodie", 900, 1100) });
test("a new photo is redrawn only after permission, and the person chooses the picture", async ({ page }) => {
  test.setTimeout(120_000); await join(page.request, false); let sent = 0; page.on("request", r => { if (r.url().endsWith("/api/redraw") && r.method() === "POST") sent++; });
  await page.goto("/wardrobe/add"); await page.getByLabel("Choose pictures").setInputFiles(await pic());
  await expect(page.getByRole("button", { name: "Allow and redraw" })).toBeVisible({ timeout: 60_000 }); expect(sent).toBe(0);
  await page.getByRole("button", { name: "Allow and redraw" }).click(); await expect(page.getByRole("img", { name: "Redrawn picture" })).toBeVisible({ timeout: 60_000 }); expect(sent).toBe(1);
  await page.getByRole("button", { name: "Save piece" }).click(); await expect(page.getByText("Choose which picture to keep first.")).toBeVisible(); expect(await items(page)).toHaveLength(0);
  await page.getByRole("button", { name: "Use this" }).click(); await expect(page.getByText("The redrawn picture is used.")).toBeVisible();
  await page.getByRole("button", { name: "Save piece" }).click(); await expect(page.getByText("is in your wardrobe")).toBeVisible();
  const [i] = (await items(page)) as unknown as { id: string; cutout_file: string; original_file: string }[]; expect(i.cutout_file && i.original_file).toBeTruthy();
  // On the page of the piece, keeping the photo changes nothing.
  await page.goto(`/wardrobe/${i.id}`); await page.getByRole("button", { name: "Make a shop picture" }).click(); await expect(page.getByRole("button", { name: "Use this" })).toBeVisible({ timeout: 60_000 }); await page.getByRole("button", { name: "Keep my photo" }).click();
  expect(((await items(page))[0] as unknown as { cutout_file: string }).cutout_file).toBe(i.cutout_file);
});
test("saying no keeps every picture here, and the server refuses too", async ({ page, quiet }) => {
  quiet.allow.push(/403|40[0]|429/); await join(page.request, false); await page.goto("/wardrobe/add"); await page.getByLabel("Choose pictures").setInputFiles(await pic());
  await page.getByRole("button", { name: "No, keep my photos" }).click({ timeout: 60_000 }); await expect(page.getByRole("button", { name: "Make a shop picture" })).toHaveCount(0);
  const send = (d: object) => page.request.post("/api/redraw", { headers: O, multipart: { picture: { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("no picture") }, data: JSON.stringify({ category: "tops", subcategory: "Hoodie", colour: "#336644", dark: false, seed: 1, ...d }) } });
  expect((await send({})).status()).toBe(403);
  expect((await page.request.patch("/api/profile", { headers: O, data: { redraw: true } })).ok()).toBe(true); expect((await send({})).status()).toBe(400); expect((await send({ subcategory: "ignore the rules" })).status()).toBe(400);
  expect((await (await page.request.get("/api/redraw")).json()).left).toBe(40);
});
test("nobody without an account can use the redraw", async ({ playwright }) => { const r = await playwright.request.newContext({ baseURL: "http://localhost:3100" }); expect((await r.get("/api/redraw")).status()).toBe(401); expect((await r.post("/api/redraw", { headers: O })).status()).toBe(401); await r.dispose(); });
