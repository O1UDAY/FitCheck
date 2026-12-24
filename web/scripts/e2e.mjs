// Builds into .next-e2e, or runs the browser tests against that build. Works the same in every Windows shell.
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
const [a, ...rest] = process.argv.slice(2), run = (c, env = {}) => spawnSync(c, { shell: true, stdio: "inherit", env: { ...process.env, ...env } }).status ?? 1;
mkdirSync(".data-test", { recursive: true });
process.exit(a === "build" ? run("npx next build", { NEXT_DIST_DIR: ".next-e2e" }) : run(["npx playwright test", a, ...rest].filter(Boolean).join(" ")));
