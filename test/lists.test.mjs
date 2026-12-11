import { test } from "vitest";
import assert from "node:assert/strict";
import { handle } from "../server/lists.mjs";

/** Stand-in for the D1 store, with the same check-and-write rule. */
const memStore = () => {
  const m = new Map();
  return {
    async get(id) { return m.has(id) ? JSON.parse(m.get(id)) : null; },
    async put(id, rec, expectedAt) {
      const cur = m.has(id) ? JSON.parse(m.get(id)).updatedAt : 0;
      if (cur !== expectedAt) return false;
      m.set(id, JSON.stringify(rec));
      return true;
    },
  };
};
const A = "user-a", B = "user-b";
const put = (store, userId, baseUpdatedAt, data, now) => handle({ method: "PUT", userId, store, now, body: JSON.stringify({ baseUpdatedAt, data }) });

test("signed-out requests are refused", async () => {
  const r = await handle({ method: "GET", userId: null, store: memStore() });
  assert.equal(r.status, 401);
});

test("new user gets empty data, then saves and reloads", async () => {
  const store = memStore();
  let r = await handle({ method: "GET", userId: A, store });
  assert.deepEqual(r.body, { updatedAt: 0, data: null });
  r = await put(store, A, 0, { lists: { x: 1 } });
  assert.equal(r.status, 200);
  const t = r.body.updatedAt;
  r = await handle({ method: "GET", userId: A, store });
  assert.equal(r.body.updatedAt, t);
  assert.deepEqual(r.body.data, { lists: { x: 1 } });
});

test("users can't see each other's lists", async () => {
  const store = memStore();
  await put(store, A, 0, { secret: "a" });
  const r = await handle({ method: "GET", userId: B, store });
  assert.equal(r.body.data, null);
});

test("a stale device gets the newer copy instead of overwriting", async () => {
  const store = memStore();
  const t1 = (await put(store, A, 0, { v: 1 })).body.updatedAt;
  await put(store, A, t1, { v: 2 });
  const stale = await put(store, A, t1, { v: 3 });
  assert.equal(stale.status, 409);
  assert.deepEqual(stale.body.data, { v: 2 });
  // A device that never loaded can't overwrite existing lists either.
  const fresh = await put(store, A, 0, { v: 4 });
  assert.equal(fresh.status, 409);
});

test("versions always move forward, even if a clock is behind", async () => {
  const store = memStore();
  const t1 = (await put(store, A, 0, { v: 1 }, 5000)).body.updatedAt;
  const t2 = (await put(store, A, t1, { v: 2 }, 1000)).body.updatedAt;
  assert.ok(t2 > t1);
});

test("bad bodies are rejected", async () => {
  const store = memStore();
  for (const b of ["nope", "{}", JSON.stringify({ data: [1], baseUpdatedAt: 0 }), JSON.stringify({ data: null, baseUpdatedAt: 0 }), JSON.stringify({ data: {} })]) {
    const r = await handle({ method: "PUT", userId: A, store, body: b });
    assert.equal(r.status, 400, b);
  }
  const big = await handle({ method: "PUT", userId: A, store, body: "x".repeat(2_000_001) });
  assert.equal(big.status, 413);
});
