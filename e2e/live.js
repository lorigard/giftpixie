// Runs the UI tests against the deployed app instead of a local build.
// Usage: npm run test:e2e:live --workspace @income-lab/gift-pixie [-- extra playwright options]
// Override the address with BASE_URL. Tests use made-up data in fresh browsers, so nothing real is touched.
import { spawnSync } from "node:child_process";

const env = { ...process.env, BASE_URL: process.env.BASE_URL || "https://giftplanner.helloloucreative.com" };
console.log(`Testing ${env.BASE_URL}`);
const r = spawnSync("npx", ["playwright", "test", ...process.argv.slice(2)], { stdio: "inherit", env, shell: true });
process.exit(r.status ?? 1);
