/**
 * GiftPixie's Worker: the API under /api, everything else is the static app (wrangler.jsonc "assets").
 *   /api/auth/*   sign-in by emailed code, sign-out, account deletion (Better Auth)
 *   /api/lists    GET / PUT the signed-in person's lists (server/lists.mjs)
 */
import { Hono } from "hono";
import { createAuth, devCodes, type Env } from "./auth.ts";
import { d1ListsStore } from "./lists-store.ts";
import { handle } from "../server/lists.mjs";

const app = new Hono<{ Bindings: Env }>();

// API answers are personal: never cache them anywhere.
app.use("/api/*", async (c, next) => {
  await next();
  c.header("cache-control", "no-store");
});

app.on(["GET", "POST"], "/api/auth/*", c => createAuth(c.env, p => c.executionCtx.waitUntil(p)).handler(c.req.raw));

app.on(["GET", "PUT"], "/api/lists", async c => {
  // Only this app's own pages may save (cookies are SameSite=Lax too).
  const origin = c.req.header("origin");
  if (c.req.method === "PUT" && origin && origin !== new URL(c.env.BETTER_AUTH_URL).origin) return c.json({ error: "Not allowed." }, 403);
  const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  const r = await handle({
    method: c.req.method,
    body: c.req.method === "PUT" ? await c.req.text() : undefined,
    userId: session?.user.id ?? null,
    store: d1ListsStore(c.env.DB),
  });
  return c.json(r.body, r.status as 200);
});

// Local development only: lets automated tests read the code that would have been emailed.
app.get("/api/dev/code", c => {
  const host = new URL(c.req.url).hostname;
  if (c.env.ENVIRONMENT !== "development" || !["localhost", "127.0.0.1"].includes(host)) return c.json({ error: "Not found." }, 404);
  const code = devCodes.get((c.req.query("email") || "").toLowerCase());
  return code ? c.json({ code }) : c.json({ error: "No code sent." }, 404);
});

app.all("/api/*", c => c.json({ error: "Not found." }, 404));

// Anything else is the app itself.
app.all("*", c => c.env.ASSETS.fetch(c.req.raw));

export default app;
