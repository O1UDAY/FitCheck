import { type NextRequest, NextResponse } from "next/server";
/** Only scripts that carry this visit's own code may run, so text smuggled into a page can never act as one. The cutout and 3D tools need WebAssembly. The address on 127.0.0.1 is the photo maker on the visitor's own computer. */
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64"), dev = process.env.NODE_ENV === "development", other = process.env.FORECAST_URL ? " " + new URL(process.env.FORECAST_URL).origin : "";
  const rule = [`default-src 'self'`, `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' blob: data:`, `font-src 'self'`, `media-src 'self' blob:`, `worker-src 'self' blob:`, `connect-src 'self' blob: data: https://api.open-meteo.com https://archive-api.open-meteo.com http://127.0.0.1:7861${other}${dev ? " ws: http://localhost:*" : ""}`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`].join("; ");
  const headers = new Headers(req.headers); headers.set("x-nonce", nonce); headers.set("Content-Security-Policy", rule); const r = NextResponse.next({ request: { headers } }); r.headers.set("Content-Security-Policy", rule); return r;
}
export const config = { matcher: [{ source: "/((?!api|_next/static|_next/image|models|ort|mediapipe|body|garments|icons|favicon.ico|manifest.webmanifest).*)", missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }] }] };
