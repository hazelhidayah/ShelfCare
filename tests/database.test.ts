import assert from "node:assert/strict";
import test from "node:test";
import { IDBFactory } from "fake-indexeddb";
import { prepareImageFile } from "../src/platform/image-file";

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();

  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(String(key), String(value)); }
}

function installBrowser(indexedDB: IDBFactory | { open: () => never }, localStorage = new MemoryStorage()) {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { indexedDB, localStorage },
  });
  return localStorage;
}

async function loadDatabase(caseName: string) {
  return import(`../src/platform/shelfcare-database.ts?test=${caseName}-${Date.now()}-${Math.random()}`);
}

function openDatabaseVersion(indexedDB: IDBFactory, version: number, upgrade: (database: IDBDatabase) => void) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("shelfcare", version);
    request.onupgradeneeded = () => upgrade(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function complete(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

test("migrates only ShelfCare records from local storage", async () => {
  const localStorage = installBrowser(new IDBFactory());
  localStorage.setItem("shelflife.profile", JSON.stringify({ name: "Nessa" }));
  localStorage.setItem("another-app.preference", "keep-me");
  const database = await loadDatabase("migration");

  assert.equal(await database.readDatabaseRecord("shelflife.profile"), JSON.stringify({ name: "Nessa" }));
  assert.equal(localStorage.getItem("shelflife.profile"), null);
  assert.equal(localStorage.getItem("another-app.preference"), "keep-me");
  assert.deepEqual(await database.listShelfCareRecords(), {
    "shelflife.profile": JSON.stringify({ name: "Nessa" }),
  });
});

test("persists records across database module instances", async () => {
  const indexedDB = new IDBFactory();
  installBrowser(indexedDB);
  const writer = await loadDatabase("writer");
  await writer.writeDatabaseRecord("shelflife.products.v3", "saved-products");

  const reader = await loadDatabase("reader");
  assert.equal(await reader.readDatabaseRecord("shelflife.products.v3"), "saved-products");
  assert.deepEqual(await reader.listShelfCareRecords(), {
    "shelflife.products.v3": "saved-products",
  });
});

test("upgrades a version-one database sequentially without losing records", async () => {
  const indexedDB = new IDBFactory();
  const versionOne = await openDatabaseVersion(indexedDB, 1, (database) => database.createObjectStore("records", { keyPath: "key" }));
  const transaction = versionOne.transaction("records", "readwrite");
  transaction.objectStore("records").put({ key: "shelflife.profile", value: "version-one-profile" });
  await complete(transaction);
  versionOne.close();
  installBrowser(indexedDB);

  const database = await loadDatabase("version-two-upgrade");
  assert.equal(await database.readDatabaseRecord("shelflife.profile"), "version-one-profile");
  const image = new Blob(["photo"], { type: "image/jpeg" });
  await database.writeDatabaseImage("product-image-1", image);
  assert.equal(await (await database.readDatabaseImage("product-image-1"))?.text(), "photo");
});

test("recovers an interrupted local-storage migration idempotently", async () => {
  const indexedDB = new IDBFactory();
  const partial = await openDatabaseVersion(indexedDB, 2, (database) => {
    database.createObjectStore("records", { keyPath: "key" });
    database.createObjectStore("images", { keyPath: "id" });
  });
  const transaction = partial.transaction("records", "readwrite");
  transaction.objectStore("records").put({ key: "shelflife.profile", value: "partial-old-value" });
  await complete(transaction);
  partial.close();
  const localStorage = installBrowser(indexedDB);
  localStorage.setItem("shelflife.profile", "recovered-new-value");
  localStorage.setItem("shelflife.calendar.v2", "recovered-calendar");

  const database = await loadDatabase("interrupted-migration");
  assert.equal(await database.readDatabaseRecord("shelflife.profile"), "recovered-new-value");
  assert.equal(await database.readDatabaseRecord("shelflife.calendar.v2"), "recovered-calendar");
  assert.equal(localStorage.getItem("shelflife.profile"), null);
  assert.equal(localStorage.getItem("shelflife.calendar.v2"), null);
});

test("ignores corrupted image records without blocking valid data", async () => {
  const indexedDB = new IDBFactory();
  const corrupted = await openDatabaseVersion(indexedDB, 2, (database) => {
    database.createObjectStore("records", { keyPath: "key" });
    database.createObjectStore("images", { keyPath: "id" });
  });
  const transaction = corrupted.transaction(["records", "images"], "readwrite");
  transaction.objectStore("records").put({ key: "shelflife.profile", value: "valid-profile" });
  transaction.objectStore("images").put({ id: "broken-image", blob: "not-a-blob" });
  await complete(transaction);
  corrupted.close();
  installBrowser(indexedDB);

  const database = await loadDatabase("corrupted-image");
  assert.equal(await database.readDatabaseRecord("shelflife.profile"), "valid-profile");
  assert.equal(await database.readDatabaseImage("broken-image"), null);
  assert.deepEqual(await database.listDatabaseImages(), []);
});

test("uses local storage when IndexedDB is unavailable", async () => {
  const localStorage = installBrowser({ open: () => { throw new Error("blocked"); } });
  const database = await loadDatabase("fallback");

  await database.writeDatabaseRecord("shelflife.calendar.v2", "fallback-calendar");
  assert.equal(localStorage.getItem("shelflife.calendar.v2"), "fallback-calendar");
  assert.equal(await database.readDatabaseRecord("shelflife.calendar.v2"), "fallback-calendar");
  assert.deepEqual(await database.listShelfCareRecords(), {
    "shelflife.calendar.v2": "fallback-calendar",
  });
});

test("fallback records override stale database records", async () => {
  const localStorage = installBrowser(new IDBFactory());
  const database = await loadDatabase("fallback-precedence");
  await database.writeDatabaseRecord("shelflife.profile", "old-profile");
  localStorage.setItem("shelflife.profile", "new-profile");

  assert.equal(await database.readDatabaseRecord("shelflife.profile"), "new-profile");
  assert.deepEqual(await database.listShelfCareRecords(), {
    "shelflife.profile": "new-profile",
  });
});

test("rejects unsupported and oversized image files before decoding", async () => {
  await assert.rejects(
    prepareImageFile({ type: "image/svg+xml", size: 100 } as File, { maxBytes: 1_000, maxDimension: 512 }),
    /JPEG, PNG, or WebP/,
  );
  await assert.rejects(
    prepareImageFile({ type: "image/jpeg", size: 1_048_577 } as File, { maxBytes: 1_048_576, maxDimension: 512 }),
    /smaller than 1 MB/,
  );
});
