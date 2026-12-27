// Lets the installed app open without a connection, with the last clothes, outfits and trips it showed.
// Everything personal sits in one cache that is emptied when someone logs in, logs out or deletes the account.
const CODE = "code-1", MINE = "mine-1", CODE_MAX = 260, MINE_MAX = 420;
const PAGES = /^\/($|(wardrobe|dress|ideas|builder|trips|stats|lookbooks|wishlist|moodboards)(\/|$))/;
const DATA = /^\/api\/(items|outfits|plans|trips|wishes|boards|lookbooks|stats|wear)(\/|$)/;
const FILES = /^\/api\/files\//;
const CLEARS = /^\/api\/(auth\/(login|logout|signup|reset)|profile)$/;
let turn = 0;
const wipe = () => { turn++; return caches.delete(MINE); };
const trim = async (cache, max) => { const keys = await cache.keys(); await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map(k => cache.delete(k))); };
/** Saves a copy, unless the account changed while the answer was on its way. */
const keep = async (name, max, key, res, was) => { if (name === MINE && was !== turn) return; const c = await caches.open(name); await c.delete(key); await c.put(key, res); if (name === MINE && was !== turn) return caches.delete(MINE); if (Math.random() < 0.1) await trim(c, max); };
const saved = async key => { const c = await caches.open(MINE), r = await c.match(key, { ignoreVary: true }); if (!r) return null; const h = new Headers(r.headers); h.set("X-Saved-Copy", "1"); return new Response(r.body, { status: r.status, headers: h }); };
const OFFLINE = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>No connection | FitCheck</title><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:14px;padding:28px;box-sizing:border-box;background:#eae9e4;color:#161616;font:17px/1.5 system-ui,sans-serif}h1{font-size:34px;line-height:1.1;margin:0}p{margin:0;max-width:34ch}a{justify-self:start;background:#161616;color:#fff;padding:13px 20px;border-radius:99px;text-decoration:none;font-weight:600}</style><h1>No connection</h1><p>This page has not been opened on this phone before, so there is no saved copy of it. Connect to the internet and try again.</p><a href="">Try again</a><p><a href="/wardrobe" style="background:none;color:inherit;padding:8px 0;text-decoration:underline">Open my wardrobe</a></p></html>`;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CODE && k !== MINE) await caches.delete(k); await self.clients.claim(); })()));
/** The network first. A saved copy steps in when there is no connection or the server is restarting. */
async function fresh(e, key, page) {
  const was = turn;
  try {
    const r = await fetch(e.request);
    if (r.ok && !r.redirected) e.waitUntil(keep(MINE, MINE_MAX, key, r.clone(), was));
    if (r.status === 401) e.waitUntil(wipe());
    return (r.status >= 502 && r.status <= 504 && (await saved(key))) || r;
  } catch (x) {
    const s = await saved(key); if (s) return s; if (!page) throw x;
    return new Response(OFFLINE, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } });
  }
}
/** Files that never change under the same address: the saved copy first. */
async function fixed(e, name, max) { const was = turn, c = await caches.open(name), had = await c.match(e.request, { ignoreVary: true }); if (had) return had; const r = await fetch(e.request); if (r.status === 200) e.waitUntil(keep(name, max, e.request.url, r.clone(), was)); return r; }
self.addEventListener("fetch", e => {
  const { request: q } = e, u = new URL(q.url); if (u.origin !== location.origin) return;
  if (q.method !== "GET") { if (CLEARS.test(u.pathname) && (q.method === "POST" || q.method === "DELETE") && !(u.pathname === "/api/profile" && q.method === "POST")) e.waitUntil(wipe()); return; }
  if (u.pathname.startsWith("/_next/static/")) return e.respondWith(fixed(e, CODE, CODE_MAX));
  if (FILES.test(u.pathname)) return e.respondWith(fixed(e, MINE, MINE_MAX));
  if (q.mode === "navigate") { if (PAGES.test(u.pathname)) e.respondWith(fresh(e, u.origin + u.pathname + "?saved-page", true)); return; }
  if (DATA.test(u.pathname)) e.respondWith(fresh(e, q.url, false));
});
