// Puts several screenshots on one sheet: node tests/sheet.mjs <out.png> <height> <files...>
import sharp from "sharp";
const [out, h, ...f] = process.argv.slice(2), im = await Promise.all(f.map(x => sharp(x).resize({ height: +h }).toBuffer({ resolveWithObject: true })));
let x = 0; const parts = im.map(i => { const p = { input: i.data, left: x, top: 0 }; x += i.info.width + 12; return p; });
await sharp({ create: { width: x, height: +h, channels: 3, background: "#f0f" } }).composite(parts).png().toFile(out);
