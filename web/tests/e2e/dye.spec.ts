import { expect, join, test } from "./kit";
/** The colouring once turned everything brighter than average into one flat tone, so light clothes looked like pencil drawings. */
test("suggested clothes keep gradual shading in every colour", async ({ page }) => {
  test.setTimeout(90_000); await join(page.request); await page.goto("/ideas"); const done = page.locator('[data-testid="dyed"][data-state="done"]'); await expect.poll(() => done.count(), { timeout: 40_000 }).toBeGreaterThan(5);
  const flat = await done.evaluateAll(l => (l as HTMLCanvasElement[]).map(c => { const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data, n = new Array(256).fill(0); let all = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n[Math.round((d[i] + d[i + 1] + d[i + 2]) / 3)]++; all++; } return Math.max(...n) / all; }));
  expect(Math.max(...flat), "share of a garment that is one single tone").toBeLessThan(0.3);
});
