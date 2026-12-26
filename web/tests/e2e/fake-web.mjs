// Stands in for the outside world in tests: the weather service on a bad day, and a small shop.
import http from "node:http";
import { readFileSync } from "node:fs";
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
  if (PAGES[at]) { s.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return s.end(PAGES[at]); }
  s.writeHead(at === "/" ? 200 : 404); s.end();
}).listen(3199);
