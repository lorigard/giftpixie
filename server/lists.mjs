// Saves and loads one signed-in person's gift lists. Platform-neutral: the caller supplies the
// verified user id and a store with:
//   get(userId)                        -> { updatedAt, data } or null
//   put(userId, record, expectedAt)    -> true if saved; false if the stored updatedAt is no longer
//                                         expectedAt (0 = no record yet). Must check and write in one step.
// Each user's data is stored under their own id, so nobody can read anyone else's.
// The Cloudflare Worker wraps this with a D1 store (worker/lists-store.ts).

const MAX_BYTES = 2_000_000;
const json = (status, body) => ({ status, body });

// Tested with a stand-in store in test/lists.test.mjs.
export async function handle({ method, body, userId, store, now = Date.now() }) {
  if (!userId) return json(401, { error: "Please sign in." });

  if (method === "GET") {
    return json(200, (await store.get(userId)) || { updatedAt: 0, data: null });
  }

  if (method === "PUT") {
    if ((body || "").length > MAX_BYTES) return json(413, { error: "That's too much data to save." });
    let req;
    try { req = JSON.parse(body || ""); } catch { return json(400, { error: "Bad request." }); }
    if (!req || typeof req.data !== "object" || req.data === null || Array.isArray(req.data) || typeof req.baseUpdatedAt !== "number") {
      return json(400, { error: "Bad request." });
    }
    const rec = { updatedAt: Math.max(now, req.baseUpdatedAt + 1), data: req.data };
    if (await store.put(userId, rec, req.baseUpdatedAt)) return json(200, { updatedAt: rec.updatedAt });
    // Another device saved since this one last loaded: send back the newer copy instead of overwriting it.
    const cur = await store.get(userId);
    return json(409, cur || { updatedAt: 0, data: null });
  }

  return json(405, { error: "Method not allowed." });
}
