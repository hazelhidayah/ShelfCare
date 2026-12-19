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
  const initialShelf = await service.list();
  assert.equal(initialShelf.ok, true);
  if (!initialShelf.ok) return;
  assert.ok(initialShelf.value.some((product) => product.id === "cosrx-snail"));
  assert.equal(initialShelf.value.length, 6);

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

  const reloaded = await new LocalProductTrackingService().list();
  assert.equal(reloaded.ok, true);
  if (reloaded.ok) {
    assert.ok(reloaded.value.some((product) => product.id === "cosrx-snail"));
    assert.ok(reloaded.value.some((product) => product.id === added.value.id));
  }
});

test("repairs missing ingredient lists for known saved products and preserves other data", async () => {
  const indexedDB = new IDBFactory();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { indexedDB, localStorage: new MemoryStorage() },
  });
  const { LocalProductTrackingService } = await import("../src/services/local/product-service");
  const { writeDatabaseRecord, readDatabaseRecord } = await import("../src/platform/shelfcare-database");
  const service = new LocalProductTrackingService();
  const savedProducts = [
    { id: "cosrx-snail", name: "Renamed by user", brand: "COSRX", category: "Skincare", daysLeft: 4, tone: "blue", icon: "S", imageUrl: null, description: "Saved description", favourite: false, addedAt: "2026-01-01", ingredients: [], expiresOn: "2027-01-01", openedOn: null, shelfLifeMonths: 6, remindOnExpiry: true, remindAfterOpening: false },
    { id: "custom-product", name: "Custom", brand: "Brand", category: "Skincare", daysLeft: 12, tone: "blue", icon: "C", imageUrl: null, description: "", favourite: false, addedAt: "2026-01-01", ingredients: [] },
    { id: "rare-blush", name: "Blush", brand: "Rare Beauty", category: "Makeup", daysLeft: 21, tone: "coral", icon: "R", imageUrl: null, description: "", favourite: false, addedAt: "2026-01-01", ingredients: ["User supplied ingredient"] },
  ];
  await writeDatabaseRecord("shelflife.products.v5", JSON.stringify({ version: 5, data: savedProducts }));

  const result = await service.list();
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.value[0].ingredients, ["Snail secretion filtrate", "Betaine", "Panthenol", "Allantoin"]);
  assert.equal(result.value[0].name, "Renamed by user");
  assert.equal(result.value[0].expiresOn, "2027-01-01");
  assert.deepEqual(result.value[1].ingredients, []);
  assert.deepEqual(result.value[2].ingredients, ["User supplied ingredient"]);

  const persisted = JSON.parse((await readDatabaseRecord("shelflife.products.v5")) ?? "null");
  assert.deepEqual(persisted.data[0].ingredients, result.value[0].ingredients);
});

test("saves a user-edited ingredient list on an existing shelf product", async () => {
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { indexedDB: new IDBFactory(), localStorage: new MemoryStorage() },
  });
  const { LocalProductTrackingService } = await import("../src/services/local/product-service");
  const service = new LocalProductTrackingService();
  const listed = await service.list();
  assert.equal(listed.ok, true);
  if (!listed.ok) return;

  const edited = await service.update(listed.value[0].id, { ingredients: ["Water", "Niacinamide", "Ceramide NP"] });
  assert.equal(edited.ok, true);
  if (!edited.ok) return;
  assert.deepEqual(edited.value.ingredients, ["Water", "Niacinamide", "Ceramide NP"]);

  const refreshed = await service.list();
  assert.equal(refreshed.ok, true);
  if (refreshed.ok) assert.deepEqual(refreshed.value[0].ingredients, ["Water", "Niacinamide", "Ceramide NP"]);
});
