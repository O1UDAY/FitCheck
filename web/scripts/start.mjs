// Runs the production site and starts it again if it ever stops by itself. Gives up after five quick failures in a row.
import { spawn } from "node:child_process";
import path from "node:path";
const next = path.join(import.meta.dirname, "..", "node_modules", "next", "dist", "bin", "next"); let quick = 0, child, ending = false;
const run = () => { const t = Date.now(); child = spawn(process.execPath, [next, "start", ...process.argv.slice(2)], { stdio: "inherit" }); child.on("exit", (code, signal) => { if (ending) process.exit(code ?? 0); quick = Date.now() - t < 20_000 ? quick + 1 : 0; console.error(`The site stopped (${signal ?? code}).`); if (quick >= 5) process.exit(1); setTimeout(run, 1000); }); };
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { ending = true; child?.kill(s); }); run();
