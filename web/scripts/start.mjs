// Runs the production site and starts it again if it ever stops by itself. Gives up after five quick failures in a row.
import { spawn } from "node:child_process";
import path from "node:path";
const next = path.join(import.meta.dirname, "..", "node_modules", "next", "dist", "bin", "next"); let quick = 0, child, ending = false;
const run = () => { const t = Date.now(); child = spawn(process.execPath, [next, "start", ...process.argv.slice(2)], { stdio: "inherit" }); child.on("exit", (code, signal) => { if (ending) process.exit(code ?? 0); quick = Date.now() - t < 20_000 ? quick + 1 : 0; console.error(`The site stopped (${signal ?? code}).`); if (quick >= 5) process.exit(1); setTimeout(run, 1000); }); };
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { ending = true; child?.kill(s); }); run();
// The free plan puts the site to sleep after 15 minutes without a visitor. A small request to its own public address stops that.
// It asks for a fixed file, so the database can still rest. KEEP_AWAKE_MINUTES=0 turns this off.
// Render shares 750 free hours a month among all sites of an account and stops them all when they run out. So the site may nap on the 31st, which leaves at least 30 hours for others.
const site = process.env.RENDER_EXTERNAL_URL, every = Number(process.env.KEEP_AWAKE_MINUTES ?? 10);
if (site && every > 0) setInterval(() => { if (new Date().getUTCDate() === 31) return; fetch(new URL("/manifest.webmanifest", site), { cache: "no-store", signal: AbortSignal.timeout(30_000) }).then(r => { if (!r.ok) console.error(`Staying awake: the site answered ${r.status}.`); return r.arrayBuffer(); }).catch(e => console.error("Staying awake: the site did not answer.", e.message)); }, every * 60_000).unref();
