import http from "node:http";
import { expect, garmentPhoto, idOf, items, join, makeTrip, O, test, tripInput, wide } from "./kit";
const plain = { name: "Linen shirt", category: "tops", subcategory: "Shirt", colour: "#eeeeee" };
test("a trip can still be edited after a must-carry piece is deleted", async ({ page, quiet }) => {
  quiet.allow.push(/404/); await join(page.request); const [bag, coat] = await idOf(page, "bag", "coat"), input = tripInput({ mustCarry: [bag], exclude: [coat] }), t = await makeTrip(page, input);
  await page.request.delete(`/api/items/${bag}`, { headers: O }); await page.request.delete(`/api/items/${coat}`, { headers: O });
  const r = await page.request.put(`/api/trips/${t.id}`, { headers: O, data: { ...input, name: "Renamed" } }); expect(r.status()).toBe(200); const now = (await (await page.request.get(`/api/trips/${t.id}`)).json()).trip.input; expect([now.name, now.mustCarry, now.exclude]).toEqual(["Renamed", [], []]);
  expect((await page.request.put(`/api/trips/${t.id}`, { headers: O, data: { ...input, mustCarry: ["00000000-0000-4000-8000-000000000000"], exclude: [] } })).status()).toBe(404);
});
test("a slow plan never overwrites a newer edit", async ({ page }) => {
  await join(page.request); const long = tripInput({}, 6); let t = await makeTrip(page, long), slow!: Promise<import("@playwright/test").APIResponse>, over = true;
  // On a quick computer the plan can be ready before the edit is sent. Then nothing was tested, so it is tried again with less waiting.
  for (const wait of [150, 60, 20, 0]) { over = false; slow = page.request.post(`/api/trips/${t.id}/plan`, { headers: O, data: { fresh: true }, timeout: 45_000 }); void slow.then(() => { over = true; }); await page.waitForTimeout(wait); if (!over) break; t = await makeTrip(page, long); }
  expect(over, "the edit has to arrive while the plan is being made").toBe(false);
  const short = { ...long, occasions: (long.occasions as { id: string }[]).slice(0, 2) }; expect((await page.request.put(`/api/trips/${t.id}`, { headers: O, data: short })).ok()).toBe(true); expect((await slow).ok()).toBe(true);
  const trip = (await (await page.request.get(`/api/trips/${t.id}`)).json()).trip; expect(trip.input.occasions).toHaveLength(2); expect(trip.plan).toBeTruthy(); expect(trip.plan.chosen.map((c: { occasion: string }) => c.occasion).sort()).toEqual((short.occasions).map(o => o.id).sort());
});
test("a reset link is never shown to an open session", async ({ page }) => {
  const email = await join(page.request, false); await page.request.post("/api/auth/reset", { headers: O, data: { email } }); await page.waitForTimeout(600); const p = await (await page.request.get("/api/profile")).text(); expect(p).toContain("/verify?token="); expect(p).not.toContain("reset?token");
});
test("bad requests get a clear refusal, not a server error", async ({ page, quiet }) => {
  quiet.allow.push(/4\d\d/); await join(page.request); const [tee, jeans, shoes] = await idOf(page, "tee", "jeans", "sneakers"), part = (id: string) => ({ id, z: 0, transform: {} }), out = (ids: string[]) => page.request.post("/api/outfits", { headers: O, multipart: { data: JSON.stringify({ name: "Look", mode: "fitting", items: ids.map(part) }) } });
  expect((await out([tee, tee])).status()).toBe(400); const ok = await out([tee, jeans, shoes]); expect(ok.ok()).toBe(true); const oid = (await ok.json()).outfit.id;
  for (const u of [`items/${tee}`, "photos", "outfits", "profile", "items"]) expect((await page.request.post(`/api/${u}`, { headers: O, data: { a: 1 } })).status(), u).toBe(400);
  const nul = await page.request.patch(`/api/items/${tee}`, { headers: O, data: { name: "a\u0000b" } }); expect(nul.status()).toBe(400);
  const book = await page.request.post("/api/lookbooks", { headers: O, data: { name: "Book" } }), b = await book.json(); expect((await page.request.patch(`/api/lookbooks/${b.id ?? b.lookbook.id}`, { headers: O, data: { outfits: [oid, oid] } })).status()).toBe(400);
  const cookie = (await page.context().cookies()).map(c => `${c.name}=${c.value}`).join("; "), t = Date.now(), status = await new Promise((ok, no) => { const r = http.request("http://localhost:3100/api/items", { method: "POST", headers: { ...O, cookie, "Content-Type": "multipart/form-data; boundary=x", "Content-Length": 180_000_000 } }, a => { ok(a.statusCode); r.destroy(); }); r.on("error", no); r.flushHeaders(); }); expect(status).toBe(413); expect(Date.now() - t).toBeLessThan(2000);
});
test("one visitor cannot try passwords on many accounts without end", async ({ page, quiet }) => {
  quiet.allow.push(/4\d\d/); const h = { ...O, "x-forwarded-for": "203.0.113.77" }, seen = new Set<number>(); for (let i = 0; i < 66; i++) seen.add((await page.request.post("/api/auth/login", { headers: h, data: { email: `x${i}-${Date.now()}@example.test`, password: "wrong-pass-123" } })).status()); expect(seen.has(429)).toBe(true);
  seen.clear(); for (let i = 0; i < 23; i++) seen.add((await page.request.post("/api/auth/reset", { headers: h, data: { email: `y${i}-${Date.now()}@example.test` } })).status()); expect([...seen].sort()).toEqual([200, 429]);
});
test("journey: style one piece, shuffle around it, save, reopen", async ({ page }) => {
  await join(page.request); const [blazer] = await idOf(page, "blazer"); await page.goto(`/wardrobe/${blazer}`); await page.getByRole("link", { name: "Style this piece" }).click(); await expect(page).toHaveURL(/dress\?with=/); const on = page.getByRole("list", { name: "This outfit" });
  const tops = new Set<string>(); for (let i = 0; i < 6; i++) { await expect(on.getByRole("link", { name: "Navy blazer" })).toBeVisible(); tops.add((await on.getByRole("link").allInnerTexts()).join()); await page.getByRole("button", { name: "Shuffle", exact: true }).click(); } expect(tops.size).toBeGreaterThan(2);
  const shoes = page.getByRole("group", { name: "Shoes" }), was = await shoes.locator(".mix-now img").getAttribute("alt"); await shoes.getByRole("button", { name: "Next shoes" }).click(); await expect(shoes.locator(".mix-now img")).not.toHaveAttribute("alt", was!); const names = (await on.getByRole("link").allInnerTexts()).sort();
  await page.getByRole("button", { name: "Save outfit" }).click(); const d = page.getByRole("dialog"); await d.getByLabel("Name").fill("Around the blazer"); await d.getByRole("button", { name: "Save outfit" }).click(); await expect(page.getByText("Saved to your outfits.")).toBeVisible();
  const o = (await (await page.request.get("/api/outfits")).json()).outfits[0]; expect(o.items).toHaveLength(names.length); await page.goto("/lookbooks"); await page.getByRole("link", { name: "Plan or change" }).click(); await expect(on.getByRole("link")).toHaveCount(names.length); expect((await on.getByRole("link").allInnerTexts()).sort()).toEqual(names);
});
test("a piece without a picture works everywhere, and a picture can be added later", async ({ page }) => {
  await join(page.request); await page.goto("/wardrobe/add"); await page.getByRole("button", { name: "Add a piece without a picture" }).click(); await page.getByLabel("Name", { exact: true }).fill(plain.name); await page.getByRole("button", { name: "Save piece" }).click(); await expect(page.getByText(/is in your wardrobe. You can add/)).toBeVisible();
  const id = (await items(page)).find(i => i.name === plain.name)!.id; await page.goto("/wardrobe"); await expect(page.getByText("20 pieces")).toBeVisible(); await page.reload(); await expect(page.getByText(plain.name)).toBeVisible();
  await page.goto(`/builder?items=${id}`); await expect(page.getByText("Linen shirt, no picture")).toBeVisible();
  await page.goto(`/dress?with=${id}`); await expect(page.getByRole("list", { name: "This outfit" }).getByRole("link", { name: "Linen shirt" })).toBeVisible(); const { full } = await makeTrip(page, tripInput({ mustCarry: [id] }, 1)); expect(JSON.stringify(full.trip.plan.items)).toContain(id);
  await page.goto(`/wardrobe/${id}`); await page.getByLabel("Add a picture").setInputFiles({ name: "s.jpg", mimeType: "image/jpeg", buffer: await garmentPhoto("shirt") }); await page.getByRole("button", { name: "Save cutout" }).click({ timeout: 40_000 }); await expect(page.getByText("Cutout saved.")).toBeVisible(); await expect(page.getByRole("link", { name: "Fix the cutout" })).toBeVisible();
});
test("unsaved work is not lost to a link", async ({ page }) => {
  await join(page.request); const seen: string[] = []; let ok = false; page.on("dialog", d => { seen.push(d.message()); return ok ? d.accept() : d.dismiss(); }); const leave = async (url: RegExp) => { ok = false; await page.getByRole("link", { name: "Packing" }).first().click(); await page.waitForTimeout(400); expect(page.url()).toMatch(url); ok = true; await page.getByRole("link", { name: "Packing" }).first().click(); await expect(page).toHaveURL(/trips$/); };
  await page.goto("/trips/new"); await page.getByLabel("Trip name").fill("Half typed"); await leave(/trips\/new/);
  await page.goto("/builder"); await page.getByRole("button", { name: "White heavy tee" }).first().click(); await leave(/builder/); const [tee] = await idOf(page, "tee"); await page.goto(`/wardrobe/${tee}`); await page.getByRole("button", { name: "Edit details" }).click(); await page.getByLabel("Name", { exact: true }).fill("Changed"); await leave(new RegExp(tee)); expect(seen).toHaveLength(6);
  await page.goto("/builder"); await page.getByRole("link", { name: "Packing" }).first().click(); await expect(page).toHaveURL(/trips$/); expect(seen).toHaveLength(6);
});
test("a long name without spaces fits every page", async ({ page }) => {
  await join(page.request); const [coat] = await idOf(page, "coat"); await page.request.patch(`/api/items/${coat}`, { headers: O, data: { name: "W".repeat(80) } }); for (const w of [360, 1440]) { await page.setViewportSize({ width: w, height: 800 }); for (const u of ["/", "/wardrobe", `/wardrobe/${coat}`, `/builder?items=${coat}`, `/builder?items=${coat}&on=body`, `/dress?with=${coat}`, `/ideas?items=${coat}`, "/stats", "/wishlist", "/moodboards", "/friends"]) { await page.goto(u); await expect(page.locator("h1").first()).toBeVisible(); await page.waitForTimeout(250); expect(await wide(page), `${u} at ${w}`).toBeLessThanOrEqual(0); } }
});
test("a replaced sample picture replaces the old garment everywhere", async ({ page }) => {
  await join(page.request); const [coat] = await idOf(page, "coat"), get = async () => (await (await page.request.get(`/api/items/${coat}`)).json()).item, before = await get(); await page.goto(`/wardrobe/${coat}`); await page.getByLabel("Replace picture").setInputFiles({ name: "h.jpg", mimeType: "image/jpeg", buffer: await garmentPhoto("hoodie") }); await page.getByRole("button", { name: "Save cutout" }).click({ timeout: 40_000 }); await expect(page.getByText("Cutout saved.")).toBeVisible();
  const now = await get(); expect(now.sample_key).toBeNull(); expect(now.anchors).toBeNull(); expect(now.cutout_file).not.toBe(before.cutout_file); const seen: string[] = []; page.on("request", r => seen.push(r.url())); await page.goto(`/dress?with=${coat}`); await expect.poll(() => seen.some(u => u.includes(now.cutout_file))).toBe(true); expect(seen.some(u => /garments\/coat/.test(u))).toBe(false);
});
