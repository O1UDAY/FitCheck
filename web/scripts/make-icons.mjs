// Draws the browser and phone icons from the mark in src/lib/mark.ts. Run it again after changing the mark: node scripts/make-icons.mjs
import { writeFileSync } from "node:fs";
import sharp from "sharp";
import { MARK } from "../src/lib/mark.ts";
const BACK = "#9c2f4a", FRONT = "#fbf8f1";
/** `size` is how much of the square the hanger fills, `round` is the corner. */
const svg = (size, round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${round}" fill="${BACK}"/><g transform="translate(50 50) scale(${size}) translate(-50 -46)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${MARK.hook}" stroke="${FRONT}" stroke-width="7"/><path d="${MARK.body}" fill="${FRONT}" stroke="${FRONT}" stroke-width="3"/><path d="${MARK.check}" stroke="${BACK}" stroke-width="8"/></g></svg>`;
const png = (s, px) => sharp(Buffer.from(s), { density: (72 * px) / 100 }).resize(px, px).png({ compressionLevel: 9 }).toBuffer();
const tile = svg(0.8, 22);
for (const px of [192, 512]) writeFileSync(`public/icons/${px}.png`, await png(tile, px));
// Phones cut these two into their own shape, so the colour goes to the edges. A maskable icon also needs a wide safe margin.
writeFileSync("public/icons/apple.png", await png(svg(0.74, 0), 180));
writeFileSync("public/icons/mask.png", await png(svg(0.6, 0), 512));
// Small tabs get a larger hanger, or the check would close up.
writeFileSync("public/icons/mark.svg", svg(0.94, 18));
const sizes = [16, 32, 48], small = await Promise.all(sizes.map(px => png(svg(0.94, 18), px))), head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let at = head.length;
sizes.forEach((px, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = px; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(small[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += small[i].length; });
writeFileSync("src/app/favicon.ico", Buffer.concat([head, ...small]));
