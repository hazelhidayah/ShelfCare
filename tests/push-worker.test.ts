import assert from "node:assert/strict";
import test from "node:test";
import worker from "../push-worker/src/index";

const siteOrigin = "https://shelfcare.pages.dev";

function envFor(database: unknown = {}) {
  return {
    DB: database,
    VAPID_PUBLIC_KEY: "public",
    VAPID_PRIVATE_KEY: "private",
    VAPID_SUBJECT: "mailto:test@example.com",
    ALLOWED_ORIGINS: `${siteOrigin},http://localhost:3000`,
  } as unknown as Parameters<typeof worker.fetch>[1];
}

test("push Worker returns its public application server key with allowed CORS", async () => {
  const response = await worker.fetch(new Request("https://push.example/v1/config", { headers: { Origin: siteOrigin } }), envFor());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), siteOrigin);
  assert.deepEqual(await response.json(), { publicKey: "public" });
});

test("push Worker rejects an origin outside its allowlist", async () => {
  const response = await worker.fetch(new Request("https://push.example/v1/config", { headers: { Origin: "https://attacker.example" } }), envFor());
  assert.equal(response.status, 403);
});

test("push Worker rejects untrusted push endpoints before persisting subscriptions", async () => {
  let wrote = false;
  const db = { prepare: () => { wrote = true; throw new Error("should not persist"); } };
  const response = await worker.fetch(new Request("https://push.example/v1/subscribe", {
    method: "POST",
    headers: { Origin: siteOrigin, "Content-Type": "application/json" },
    body: JSON.stringify({ token: "a".repeat(64), timezone: "Asia/Singapore", subscription: { endpoint: "https://attacker.example/push", keys: { p256dh: "key", auth: "auth" } } }),
  }), envFor(db));
  assert.equal(response.status, 400);
  assert.equal(wrote, false);
});

test("push Worker validates schedules and requires a registered device token", async () => {
  const db = {
    prepare: () => ({ bind: () => ({ first: async () => null }) }),
  };
  const response = await worker.fetch(new Request("https://push.example/v1/schedule", {
    method: "PUT",
    headers: { Origin: siteOrigin, Authorization: `Bearer ${"a".repeat(64)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ timezone: "Asia/Singapore", morningTime: "08:30", nightTime: null, expiry: [] }),
  }), envFor(db));
  assert.equal(response.status, 401);
});
