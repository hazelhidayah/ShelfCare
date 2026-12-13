import assert from "node:assert/strict";
import test from "node:test";
import { IDBFactory } from "fake-indexeddb";

class MemoryStorage implements Storage {
  private readonly values = new Map<string, string>();
  get length() { return this.values.size; }
  clear() { this.values.clear(); }
  getItem(key: string) { return this.values.get(key) ?? null; }
  key(index: number) { return [...this.values.keys()][index] ?? null; }
  removeItem(key: string) { this.values.delete(key); }
  setItem(key: string, value: string) { this.values.set(String(key), String(value)); }
}

test("stores uploaded product photos as Blobs instead of product JSON", async () => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { indexedDB: new IDBFactory(), localStorage: new MemoryStorage() },
  });
  const [{ LocalProductTrackingService }, database] = await Promise.all([
    import("../src/services/local/product-service"),
    import("../src/platform/shelfcare-database"),
  ]);
  const service = new LocalProductTrackingService();
  const imageBlob = new Blob(["jpeg-data"], { type: "image/jpeg" });

  const added = await service.add({
    name: "Test Serum",
    brand: "ShelfCare",
    category: "Skincare",
    daysLeft: 180,
    imageBlob,
  });
  assert.equal(added.ok, true);
  if (!added.ok) return;
  assert.match(added.value.imageUrl ?? "", /^blob:/);
  assert.match(added.value.imageId ?? "", /^product-image-/);

  const raw = await database.readDatabaseRecord("shelflife.products.v5");
  assert.ok(raw);
  assert.doesNotMatch(raw, /data:image/);
  assert.match(raw, new RegExp(added.value.imageId ?? "missing-image-id"));
  const images = await database.listDatabaseImages();
  assert.equal(images.length, 1);
  assert.equal(await images[0].blob.text(), "jpeg-data");
});
