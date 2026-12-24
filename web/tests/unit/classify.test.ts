import sharp from "sharp";
import { expect, it } from "vitest";
import { byShape } from "../../src/lib/vision/classify";
const guess = async (name: string) => { const { data, info } = await sharp(`public/garments/${name}.webp`).ensureAlpha().trim().toBuffer({ resolveWithObject: true }), N = 96, a = await sharp(data).resize(N, N, { fit: "fill" }).extractChannel(3).raw().toBuffer(); return byShape(Uint8Array.from(a, v => (v > 127 ? 1 : 0)), N, info.height / info.width)?.subcategory ?? null; };
it("reads the kind of garment from its outline", async () => { for (const [n, k] of [["shirt", "Shirt"], ["knit", "Shirt"], ["hoodie", "Shirt"], ["tee", "T-shirt"], ["teeblack", "T-shirt"], ["jeans", "Trousers"], ["trousers", "Trousers"], ["cargo", "Trousers"], ["sneakers", "Sneakers"]]) expect(await guess(n), n).toBe(k); });
it("says nothing about a plain block", () => { expect(byShape(new Uint8Array(96 * 96).fill(1), 96, 1)).toBeNull(); });
