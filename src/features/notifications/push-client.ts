import { Product } from "@/src/domain/models";
import { productExpiryDate } from "@/src/domain/product-life";
import { readDatabaseRecord, writeDatabaseRecord } from "@/src/platform/shelfcare-database";

export type RoutineReminderTimes = Readonly<{ morningTime: string | null; nightTime: string | null }>;
type SavedPushDevice = { token: string };
type PushSchedule = RoutineReminderTimes & { timezone: string; expiry: { id: string; dueAt: number }[] };

const apiBase = ((import.meta as ImportMeta & { env?: ImportMetaEnv }).env?.VITE_PUSH_API_BASE)?.replace(/\/$/, "") ?? "";
const deviceKey = "shelflife.push.v1";
export const pushNotificationsConfigured = Boolean(apiBase);

function requireApi(): string {
  if (!apiBase) throw new Error("Push reminders are not configured for this build yet.");
  return apiBase;
}

async function deviceToken(): Promise<string> {
  const saved = JSON.parse(await readDatabaseRecord(deviceKey) ?? "null") as SavedPushDevice | null;
  if (saved?.token) return saved.token;
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replaceAll("-", "");
  await writeDatabaseRecord(deviceKey, JSON.stringify({ token } satisfies SavedPushDevice));
  return token;
}

async function apiFetch(path: string, init: RequestInit = {}, token?: string): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${requireApi()}${path}`, { ...init, headers, credentials: "omit", cache: "no-store" });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(result?.error === "not_subscribed" ? "This device is not connected to ShelfCare reminders. Turn reminders off and on to reconnect." : "ShelfCare could not update push reminders. Please try again.");
  }
  return response;
}

function base64UrlBytes(value: string): Uint8Array {
  const padded = value + "=".repeat((4 - value.length % 4) % 4);
  const decoded = atob(padded.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(decoded, (character) => character.charCodeAt(0));
}

export async function enablePushNotifications(): Promise<void> {
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("Push notifications are not supported by this browser.");
  if (!window.isSecureContext) throw new Error("Push notifications need a secure connection (HTTPS or localhost).");
  requireApi();
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notification permission was not granted. You can change it in your browser settings.");
  const token = await deviceToken();
  const configResponse = await apiFetch("/v1/config");
  const { publicKey } = await configResponse.json() as { publicKey?: string };
  if (!publicKey) throw new Error("Push notifications are not configured on the ShelfCare server yet.");
  const registration = await navigator.serviceWorker.register("./service-worker.js", { scope: "./" });
  const ready = await navigator.serviceWorker.ready;
  const existing = await ready.pushManager.getSubscription();
  const subscription = existing ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlBytes(publicKey) as BufferSource });
  await apiFetch("/v1/subscribe", { method: "POST", body: JSON.stringify({ token, subscription: subscription.toJSON(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC" }) }, token);
}

async function expiryDateEventId(dueAt: number): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`expiry-date:${dueAt}`));
  let binary = "";
  new Uint8Array(digest).forEach((byte) => { binary += String.fromCharCode(byte); });
  return `e_${btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")}`;
}

function expiryReminderAt(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(year, month - 1, day - 1, 9, 0, 0, 0).getTime();
}

export async function buildPushSchedule(products: readonly Product[], times: RoutineReminderTimes): Promise<PushSchedule> {
  const expiryTimes = new Set<number>();
  for (const product of products) {
    if (product.remindOnExpiry && product.expiresOn) {
      const dueAt = expiryReminderAt(product.expiresOn);
      if (dueAt > Date.now()) expiryTimes.add(dueAt);
    }
    const openedDate = productExpiryDate({ ...product, expiresOn: null });
    if (product.remindAfterOpening && openedDate) {
      const dueAt = expiryReminderAt(openedDate);
      if (dueAt > Date.now()) expiryTimes.add(dueAt);
    }
  }
  const expiry = await Promise.all([...expiryTimes].map(async (dueAt) => ({ id: await expiryDateEventId(dueAt), dueAt })));
  return { ...times, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC", expiry };
}

export async function updatePushSchedule(products: readonly Product[], times: RoutineReminderTimes): Promise<void> {
  const token = JSON.parse(await readDatabaseRecord(deviceKey) ?? "null") as SavedPushDevice | null;
  if (!token?.token) return;
  await apiFetch("/v1/schedule", { method: "PUT", body: JSON.stringify(await buildPushSchedule(products, times)) }, token.token);
}

export async function disablePushNotifications(): Promise<void> {
  const saved = JSON.parse(await readDatabaseRecord(deviceKey) ?? "null") as SavedPushDevice | null;
  if (saved?.token) await apiFetch("/v1/subscribe", { method: "DELETE" }, saved.token);
  if ("serviceWorker" in navigator) {
    const registration = await navigator.serviceWorker.getRegistration("./");
    const subscription = await registration?.pushManager.getSubscription();
    await subscription?.unsubscribe();
  }
  await writeDatabaseRecord(deviceKey, "null");
}
