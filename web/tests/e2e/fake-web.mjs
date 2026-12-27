// Stands in for the outside world in tests: the weather service on a bad day, and a small shop.
import http from "node:http";
import { readFileSync } from "node:fs";
import sharp from "sharp";
const AT = "http://localhost:3199", photo = readFileSync("public/garments/knit.webp");
const page = (head, body = "") => `<!doctype html><html><head><title>A shop</title>${head}</head><body>${body}</body></html>`;
const PAGES = {
  "/shop/jumper": page(`<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": [{ "@type": "BreadcrumbList" }, { "@type": "Product", name: "Ribbed wool jumper", brand: { "@type": "Brand", name: "Northfold" }, image: ["/shop/photo.webp"], offers: { "@type": "Offer", price: "2499.00", priceCurrency: "INR" } }] })}</script>`),
  "/shop/preview": page(`<meta property="og:title" content="Canvas &amp; cotton tee"><meta property="og:image" content="${AT}/shop/photo.webp"><meta property="product:price:amount" content="1.299,00"><meta property="product:price:currency" content="EUR">`),
  "/shop/nothing": page("", "<p>No product here</p>"),
};
http.createServer((q, s) => {
  const at = q.url ?? "/";
  // Refuses one town the way a busy shared address is refused. Every other town gets the real service.
  if (at.startsWith("/forecast")) { if (/latitude=15.59152/.test(at)) { s.writeHead(429, { "Content-Type": "application/json" }); return s.end('{"reason":"Daily API request limit exceeded."}'); } s.writeHead(307, { Location: "https://api.open-meteo.com/v1" + at }); return s.end(); }
  if (at === "/shop/photo.webp") { s.writeHead(200, { "Content-Type": "image/webp" }); return s.end(photo); }
  if (at === "/shop/inside") { s.writeHead(302, { Location: "http://127.0.0.1:3100/api/items" }); return s.end(); }
  // The redraw service. It answers with a clean jumper on white, or an error for the seed nobody picks by chance.
  if (at.startsWith("/client/v4/accounts/")) { const parts = []; q.on("data", d => parts.push(d)); return void q.on("end", async () => {
    const sent = Buffer.concat(parts).toString("latin1"), say = (n, j) => { s.writeHead(n, { "Content-Type": "application/json" }); s.end(JSON.stringify(j)); };
    if (q.headers.authorization !== "Bearer test-token" || !at.includes("/test-account/ai/run/@cf/")) return say(401, { errors: [{ code: 10000 }] });
    if (!/name="input_image_0"/.test(sent) || !/name="prompt"/.test(sent)) return say(400, { errors: [{ code: 5006 }] });
    if (/umbrella/.test(sent)) return say(429, { errors: [{ code: 4006 }] });
    const image = await sharp({ create: { width: 1024, height: 1024, channels: 3, background: "#fff" } }).composite([{ input: await sharp(photo).resize(820, 820, { fit: "inside" }).toBuffer() }]).jpeg().toBuffer(); say(200, { result: { image: image.toString("base64") }, success: true }); }); }
  if (PAGES[at]) { s.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return s.end(PAGES[at]); }
  s.writeHead(at === "/" ? 200 : 404); s.end();
}).listen(3199);
