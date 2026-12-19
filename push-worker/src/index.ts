import { buildPushPayload, type PushSubscription, type VapidKeys } from "@block65/webcrypto-web-push";

interface Env {
  DB: D1Database;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  ALLOWED_ORIGINS: string;
}

type Device = {
  token_hash: string;
  endpoint: string;
  subscription_json: string;
  timezone: string;
  morning_time: string | null;
  night_time: string | null;
  last_morning_date: string | null;
  last_night_date: string | null;
};

const maxBodyBytes = 64_000;
const endpointHostAllowed = (host: string) => host === "fcm.googleapis.com" || host.endsWith(".push.services.mozilla.com") || host === "web.push.apple.com" || host.endsWith(".push.apple.com");

function corsHeaders(origin: string, env: Env): Headers {
  const allowed = env.ALLOWED_ORIGINS.split(",").map((item) => item.trim()).filter(Boolean);
  const headers = new Headers({ "Vary": "Origin", "Cache-Control": "no-store" });
  if (allowed.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Authorization,Content-Type");
    headers.set("Access-Control-Max-Age", "600");
  }
  return headers;
}

function json(request: Request, env: Env, body: unknown, status = 200): Response {
  const headers = corsHeaders(request.headers.get("Origin") ?? "", env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status, headers });
}

function validTime(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value));
}

async function readBody<T>(request: Request): Promise<T | null> {
  const size = Number(request.headers.get("Content-Length") ?? 0);
  if (size > maxBodyBytes) return null;
  try {
    const raw = await request.text();
    if (raw.length > maxBodyBytes) return null;
    return JSON.parse(raw) as T;
  } catch { return null; }
}

async function digestToken(token: string): Promise<string> {
  const bytes = new TextEncoder().encode(token);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function authenticatedToken(request: Request, env: Env): Promise<string | null> {
  const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!/^[A-Za-z0-9_-]{40,100}$/.test(token)) return null;
  const hash = await digestToken(token);
  const row = await env.DB.prepare("SELECT token_hash FROM push_devices WHERE token_hash = ?").bind(hash).first<{ token_hash: string }>();
  return row?.token_hash ?? null;
}

function validSubscription(value: unknown): value is PushSubscription {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<PushSubscription>;
  if (typeof candidate.endpoint !== "string" || candidate.endpoint.length > 2048) return false;
  try {
    const endpoint = new URL(candidate.endpoint);
    if (endpoint.protocol !== "https:" || endpoint.port && endpoint.port !== "443" || endpoint.username || endpoint.password || !endpointHostAllowed(endpoint.hostname)) return false;
  } catch { return false; }
  return !!candidate.keys && typeof candidate.keys.p256dh === "string" && candidate.keys.p256dh.length <= 256 && typeof candidate.keys.auth === "string" && candidate.keys.auth.length <= 256;
}

async function sendPush(device: Device, env: Env, payload: { title: string; body: string; tag: string; path: string }): Promise<number> {
  const subscription = JSON.parse(device.subscription_json) as PushSubscription;
  const vapid: VapidKeys = { subject: env.VAPID_SUBJECT, publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY };
  const request = await buildPushPayload({ data: JSON.stringify(payload), options: { ttl: 86400 } }, subscription, vapid);
  const result = await fetch(subscription.endpoint, { ...request, redirect: "manual" });
  return result.status;
}

async function removeExpiredDevice(env: Env, tokenHash: string) {
  await env.DB.prepare("DELETE FROM push_devices WHERE token_hash = ?").bind(tokenHash).run();
}

async function recordReminderAttempt(env: Env, tokenHash: string, eventId: string, sentAt: number | null): Promise<void> {
  await env.DB.prepare("UPDATE expiry_reminders SET attempts=attempts+1, last_attempt_at=?, sent_at=? WHERE token_hash=? AND event_id=? AND sent_at IS NULL")
    .bind(sentAt ?? Date.now(), sentAt, tokenHash, eventId).run();
}

async function handleApi(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get("Origin") ?? "";
  const allowedOrigins = env.ALLOWED_ORIGINS.split(",").map((value) => value.trim()).filter(Boolean);
  if (!allowedOrigins.includes(origin)) return json(request, env, { error: "origin_not_allowed" }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(origin, env) });

  const path = new URL(request.url).pathname;
  if (path === "/v1/config" && request.method === "GET") return json(request, env, { publicKey: env.VAPID_PUBLIC_KEY });

  if (path === "/v1/subscribe" && request.method === "POST") {
    const body = await readBody<{ token?: string; timezone?: string; subscription?: unknown }>(request);
    if (!body || !body.token || !/^[A-Za-z0-9_-]{40,100}$/.test(body.token) || typeof body.timezone !== "string" || body.timezone.length > 80 || !validSubscription(body.subscription)) return json(request, env, { error: "invalid_subscription" }, 400);
    try { new Intl.DateTimeFormat("en", { timeZone: body.timezone }); } catch { return json(request, env, { error: "invalid_timezone" }, 400); }
    const hash = await digestToken(body.token);
    const now = Date.now();
    await env.DB.prepare(`INSERT INTO push_devices (token_hash, endpoint, subscription_json, timezone, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(token_hash) DO UPDATE SET endpoint=excluded.endpoint, subscription_json=excluded.subscription_json, timezone=excluded.timezone, updated_at=excluded.updated_at`)
      .bind(hash, body.subscription.endpoint, JSON.stringify(body.subscription), body.timezone, now, now).run();
    return json(request, env, { ok: true });
  }

  if (path === "/v1/schedule" && request.method === "PUT") {
    const tokenHash = await authenticatedToken(request, env);
    if (!tokenHash) return json(request, env, { error: "not_subscribed" }, 401);
    const body = await readBody<{ timezone?: string; morningTime?: unknown; nightTime?: unknown; expiry?: unknown }>(request);
    if (!body || typeof body.timezone !== "string" || body.timezone.length > 80 || !validTime(body.morningTime ?? null) || !validTime(body.nightTime ?? null) || !Array.isArray(body.expiry) || body.expiry.length > 900) return json(request, env, { error: "invalid_schedule" }, 400);
    try { new Intl.DateTimeFormat("en", { timeZone: body.timezone }); } catch { return json(request, env, { error: "invalid_timezone" }, 400); }
    const events: { id: string; dueAt: number }[] = [];
    for (const item of body.expiry) {
      if (!item || typeof item !== "object") return json(request, env, { error: "invalid_schedule" }, 400);
      const { id, dueAt } = item as { id?: unknown; dueAt?: unknown };
      if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(id) || !Number.isSafeInteger(dueAt) || (dueAt as number) < Date.now() - 86_400_000 || (dueAt as number) > Date.now() + 2 * 366 * 86_400_000) return json(request, env, { error: "invalid_schedule" }, 400);
      events.push({ id, dueAt: dueAt as number });
    }
    const batch = [env.DB.prepare("UPDATE push_devices SET timezone=?, morning_time=?, night_time=?, updated_at=? WHERE token_hash=?").bind(body.timezone, body.morningTime ?? null, body.nightTime ?? null, Date.now(), tokenHash), env.DB.prepare("DELETE FROM expiry_reminders WHERE token_hash=?").bind(tokenHash)];
    for (const event of events) batch.push(env.DB.prepare("INSERT INTO expiry_reminders (token_hash,event_id,due_at) VALUES (?,?,?)").bind(tokenHash, event.id, event.dueAt));
    await env.DB.batch(batch);
    return json(request, env, { ok: true, scheduled: events.length });
  }

  if (path === "/v1/subscribe" && request.method === "DELETE") {
    const tokenHash = await authenticatedToken(request, env);
    if (!tokenHash) return json(request, env, { error: "not_subscribed" }, 401);
    await removeExpiredDevice(env, tokenHash);
    return json(request, env, { ok: true });
  }
  return json(request, env, { error: "not_found" }, 404);
}

async function sendDueReminders(env: Env): Promise<void> {
  const now = Date.now();
  const due = await env.DB.prepare(`SELECT r.token_hash, r.event_id, d.endpoint, d.subscription_json, d.timezone, d.morning_time, d.night_time, d.last_morning_date, d.last_night_date
    FROM expiry_reminders r JOIN push_devices d USING(token_hash)
    WHERE r.sent_at IS NULL AND r.due_at <= ? AND r.attempts < 4
      AND (r.last_attempt_at IS NULL OR r.last_attempt_at <= ? - CASE r.attempts WHEN 0 THEN 0 WHEN 1 THEN 60000 WHEN 2 THEN 300000 ELSE 1800000 END)
    LIMIT 100`).bind(now, now).all<Device & { event_id: string }>();
  for (const reminder of due.results ?? []) {
    try {
      const status = await sendPush(reminder, env, { title: "ShelfCare expiry reminder", body: "One or more saved products have reached a reminder date.", tag: `expiry-${reminder.event_id}`, path: "./?tab=Shelf" });
      if (status === 404 || status === 410) { await removeExpiredDevice(env, reminder.token_hash); continue; }
      if (status >= 200 && status < 300) await recordReminderAttempt(env, reminder.token_hash, reminder.event_id, now);
      else await recordReminderAttempt(env, reminder.token_hash, reminder.event_id, null);
    } catch { await recordReminderAttempt(env, reminder.token_hash, reminder.event_id, null); }
  }

  const devices = await env.DB.prepare("SELECT * FROM push_devices WHERE morning_time IS NOT NULL OR night_time IS NOT NULL").all<Device>();
  for (const device of devices.results ?? []) {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", { timeZone: device.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(now));
      const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
      const localDate = `${part("year")}-${part("month")}-${part("day")}`;
      const minute = `${part("hour")}:${part("minute")}`;
      for (const routine of ["morning", "night"] as const) {
        const setTime = routine === "morning" ? device.morning_time : device.night_time;
        const lastDate = routine === "morning" ? device.last_morning_date : device.last_night_date;
        const minuteDifference = Number(minute.slice(0, 2)) * 60 + Number(minute.slice(3)) - Number(setTime?.slice(0, 2)) * 60 - Number(setTime?.slice(3));
        if (!setTime || minuteDifference < 0 || minuteDifference > 5 || lastDate === localDate) continue;
        const status = await sendPush(device, env, { title: routine === "morning" ? "Your morning routine" : "Your night routine", body: "Your ShelfCare routine is ready when you are.", tag: `routine-${routine}-${localDate}`, path: "./?tab=Routine" });
        if (status === 404 || status === 410) { await removeExpiredDevice(env, device.token_hash); break; }
        if (status >= 200 && status < 300) await env.DB.prepare(`UPDATE push_devices SET last_${routine}_date=? WHERE token_hash=? AND (last_${routine}_date IS NULL OR last_${routine}_date < ?)`)
          .bind(localDate, device.token_hash, localDate).run();
      }
    } catch { /* Invalid timezone or transient push errors are isolated to this device. */ }
  }
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      const origin = request.headers.get("Origin") ?? "";
      const allowed = env.ALLOWED_ORIGINS.split(",").map((value) => value.trim());
      if (!allowed.includes(origin)) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: corsHeaders(origin, env) });
    }
    try { return await handleApi(request, env); }
    catch { return json(request, env, { error: "service_unavailable" }, 503); }
  },
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(sendDueReminders(env));
  },
};

export default worker;
