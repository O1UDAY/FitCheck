// Irons new pictures for Ideas with the same code the site uses on uploads. Give it the cutouts, one or more: node scripts/iron-shop.mjs Shirt=path/shirt.png
// It writes public/shop/<file name>.webp. The kind of garment decides how hard it is ironed.
import { basename, extname } from "node:path";
import sharp from "sharp";
import { ironFor, press, trimEdge } from "../src/lib/vision/press.ts";
for (const arg of process.argv.slice(2)) {
  const [kind, file] = arg.split(/=(.*)/s), how = ironFor({ category: /jean|trouser|pants|chino|jogger|short(s|$)/i.test(kind) && !/shirt/i.test(kind) ? "bottoms" : "tops", subcategory: kind });
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), d = new Uint8ClampedArray(data);
  trimEdge(press(d, info.width, info.height, how), info.width, info.height);
  const name = `${basename(file, extname(file))}.webp`; await sharp(Buffer.from(d.buffer), { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 86, alphaQuality: 95 }).toFile(`public/shop/${name}`); console.log(kind, name);
}
