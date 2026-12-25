// Lets the site use its DATABASE_URL path in tests without a PostgreSQL install: speaks the PostgreSQL network protocol in front of the embedded database.
import net from "node:net";
import { PGlite } from "@electric-sql/pglite";
const db = await PGlite.create(), msg = (t, b) => { const h = Buffer.alloc(5); h.write(t); h.writeInt32BE(b.length + 4, 1); return Buffer.concat([h, b]); }, int = n => { const b = Buffer.alloc(4); b.writeInt32BE(n); return b; }, param = (k, v) => msg("S", Buffer.from(`${k}\0${v}\0`));
const hello = Buffer.concat([msg("R", int(0)), param("server_version", "17.0"), param("client_encoding", "UTF8"), param("DateStyle", "ISO, MDY"), param("integer_datetimes", "on"), msg("K", Buffer.concat([int(1), int(1)])), msg("Z", Buffer.from("I"))]);
// The embedded database has one session, so a connection keeps it until its transaction is over.
let owner = null; const waiting = [], take = s => (owner === s ? Promise.resolve() : owner === null ? ((owner = s), Promise.resolve()) : new Promise(r => waiting.push({ s, r }))), free = () => { owner = null; const n = waiting.shift(); if (n) { owner = n.s; n.r(); } };
net.createServer(s => {
  let buf = Buffer.alloc(0), started = false, group = [], work = Promise.resolve();
  const run = data => { work = work.then(async () => { await take(s); const out = Buffer.from(await db.execProtocolRaw(data, { syncToFs: false })); if (out.subarray(-6, -5).toString() !== "Z" || out.at(-1) === 73) free(); if (!s.destroyed) s.write(out); }).catch(e => { console.error(e); if (owner === s) free(); s.destroy(); }); };
  s.on("data", d => {
    buf = Buffer.concat([buf, d]);
    if (!started) { if (buf.length < 4 || buf.length < buf.readInt32BE(0)) return; buf = buf.subarray(buf.readInt32BE(0)); started = true; s.write(hello); }
    while (buf.length >= 5 && buf.length >= buf.readInt32BE(1) + 1) { const n = buf.readInt32BE(1) + 1, m = buf.subarray(0, n), t = String.fromCharCode(m[0]); buf = buf.subarray(n); if (t === "X") return s.end(); group.push(m); if (t === "S" || t === "Q") { run(Buffer.concat(group)); group = []; } }
  });
  s.on("error", () => {}); s.on("close", () => { work.then(() => { if (owner === s) free(); }); });
}).listen(Number(process.env.PG_PORT || 3198), "127.0.0.1", () => console.log("ready"));
