// Uploads a person photo in the fitting room, waits for detection, puts pieces on by dragging, and takes pictures.
// node tests/fit.mjs <out dir> <photo> <tag> <sample key,...>
import { chromium } from "@playwright/test";
const [out, photo, tag, keys] = process.argv.slice(2), B = process.env.BASE || "http://localhost:3000";
const b = await chromium.launch({ channel: "msedge" }), x = await b.newContext({ viewport: { width: 1440, height: 1000 }, storageState: `${out}/state.json` }), p = await x.newPage();
p.on("pageerror", e => console.log("PAGE", e.message)); p.on("console", m => m.type() === "error" && !/INFO|TensorFlow/.test(m.text()) && console.log("ERR", m.text().slice(0, 200)));
const items = (await (await x.request.get(B + "/api/items")).json()).items, ids = keys.split(",").map(k => items.find(i => i.sample_key === k).id);
await p.goto(`${B}/fitting?wear=${ids.join(",")}`); await p.getByText("Add your photo").waitFor(); const t0 = Date.now();
await p.locator('input[type=file]').first().setInputFiles(photo);
await p.waitForFunction(() => document.querySelector('canvas[aria-label^="Your photo"]'), null, { timeout: 70000 }); await p.getByText(/Finding|Saving privately|Looking/).waitFor({ state: "detached" }); await p.waitForTimeout(1500);
console.log("detected in", Date.now() - t0, "ms;", await p.locator('[role=note] li').allTextContents());
await p.locator("section[aria-label=Fitting]").screenshot({ path: `${out}/${tag}-worn.png` });
await p.getByRole("button", { name: "Body points" }).click(); await p.locator("section[aria-label=Fitting]").screenshot({ path: `${out}/${tag}-points.png` });
await b.close();
