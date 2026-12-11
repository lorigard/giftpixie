import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end UI tests (see e2e/README.md).
 * By default they build the app and run it with its API on a fresh local database (scripts/local-server.js).
 * Set BASE_URL to test a deployed copy instead (sign-in tests are skipped there), e.g.
 *   BASE_URL=https://giftplanner.helloloucreative.com npm run test:e2e
 * Tests only use made-up data, kept in each test's own fresh browser storage.
 */
const remote = process.env.BASE_URL;
const PORT = 4174;

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI || remote ? 1 : 0,
  fullyParallel: true,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: remote ?? `http://127.0.0.1:${PORT}`,
    // The offline service worker would cache between runs; tests check the page itself.
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop-chrome", use: { ...devices["Desktop Chrome"] } },
    { name: "iphone-safari", use: { ...devices["iPhone 15"] } },
    { name: "android-chrome", use: { ...devices["Pixel 7"] } },
  ],
  webServer: remote ? undefined : {
    command: `npm run build && node scripts/local-server.js ${PORT}`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
