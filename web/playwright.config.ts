import { defineConfig } from "@playwright/test";
import path from "node:path";
/** Runs against a production build with its own data folder, so your own wardrobe is never touched. Build first: npm run build:e2e */
const run = process.env.E2E_RUN ?? (process.env.E2E_RUN = String(Date.now())), launchOptions = { args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] };
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: 3, timeout: 60_000, expect: { timeout: 10_000 }, reporter: [["list"], ["json", { outputFile: ".data-test/e2e.json" }]], outputDir: ".data-test/results",
  use: { baseURL: "http://localhost:3100", channel: process.env.PW_CHANNEL ?? "msedge", viewport: { width: 1360, height: 860 }, launchOptions, trace: "off", screenshot: "only-on-failure", actionTimeout: 12_000 },
  // E2E_DB=1 runs the site the way a host such as Render does: a database over the network, pictures inside it.
  globalSetup: "./tests/e2e/warm.ts",
  webServer: [
    ...(process.env.E2E_DB ? [{ command: "node tests/e2e/pg-bridge.mjs", port: 3198 }] : []),
    { command: "node tests/e2e/fake-fashn.mjs", port: 3199 },
    { command: "npx next start -p 3100 > .data-test/server.log 2>&1", port: 3100, timeout: 60_000, stdout: "ignore", env: { NEXT_DIST_DIR: ".next-e2e", DATA_DIR: path.resolve(".data-test", "e2e-" + run), FASHN_API_URL: "http://localhost:3199/v1", FASHN_API_KEY: "local-stub", FORECAST_URL: "http://localhost:3199/forecast", TREND_FEEDS: "http://localhost:3199/feed1,http://localhost:3199/feed2,http://localhost:3199/feed3", TRYON_TIMEOUT_MS: "4000", SIGNUPS_PER_HOUR: "1000", TEST_CLOTHES: "1", ...(process.env.E2E_DB ? { DATABASE_URL: "postgres://test:test@127.0.0.1:3198/test", FILES_IN_DB: "1" } : {}) } },
  ],
});
