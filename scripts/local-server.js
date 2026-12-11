// Starts the whole app (static files + API) on this computer with a fresh, empty local database.
// Used by the UI tests; also handy by hand:  node scripts/local-server.js [port]
// Sign-in codes are printed here instead of emailed. Nothing touches Cloudflare.
import { spawn, spawnSync } from "node:child_process";
import { rmSync } from "node:fs";
import { randomBytes } from "node:crypto";

const port = process.argv[2] || "8787";
const state = `.wrangler/local-${port}`;
const run = (args, opts = {}) => spawnSync("npx", ["wrangler", ...args], { stdio: "inherit", shell: true, ...opts });

rmSync(state, { recursive: true, force: true });
const migrated = run(["d1", "migrations", "apply", "DB", "--env", "local", "--local", "--persist-to", state]);
if (migrated.status !== 0) process.exit(migrated.status ?? 1);

const url = `http://127.0.0.1:${port}`;
const dev = spawn("npx", [
  "wrangler", "dev", "--env", "local", "--local", "--ip", "127.0.0.1", "--port", port, "--persist-to", state,
  "--var", `BETTER_AUTH_URL:${url}`,
  // A throwaway signing key for this local run only.
  "--var", `BETTER_AUTH_SECRET:${randomBytes(32).toString("hex")}`,
  "--show-interactive-dev-session=false",
], { stdio: "inherit", shell: true });
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => { dev.kill(); process.exit(0); });
dev.on("exit", code => process.exit(code ?? 0));
