import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = path.resolve(new URL("..", import.meta.url).pathname);

async function filesUnder(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => entry.isDirectory() ? filesUnder(path.join(directory, entry.name)) : [path.join(directory, entry.name)]));
  return nested.flat();
}

test("declares one contract for every bounded service", async () => {
  const contracts = await readFile(path.join(root, "src/services/contracts.ts"), "utf8");
  for (const service of ["ProductTrackingService", "BarcodeService", "IngredientService", "RoutineService", "InsightService", "CalendarService"]) assert.match(contracts, new RegExp(`interface ${service}`));
});

test("feature modules never depend on concrete service adapters", async () => {
  const files = (await filesUnder(path.join(root, "src/features"))).filter((file) => /\.tsx?$/.test(file));
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, /services\/local/, `${path.relative(root, file)} bypasses a service contract`);
  }
});

test("only the composition root constructs service adapters", async () => {
  const files = (await filesUnder(path.join(root, "src"))).filter((file) => /\.tsx?$/.test(file) && !file.endsWith("container.ts") && !file.includes(`${path.sep}services${path.sep}local${path.sep}`));
  for (const file of files) {
    const source = await readFile(file, "utf8");
    assert.doesNotMatch(source, /new Local\w+Service/, `${path.relative(root, file)} bypasses the composition root`);
  }
});

test("routine limits are shared by the editor and service", async () => {
  const models = await readFile(path.join(root, "src/domain/models.ts"), "utf8");
  const editor = await readFile(path.join(root, "src/features/routines/routine-editor-sheet.tsx"), "utf8");
  const service = await readFile(path.join(root, "src/services/local/routine-service.ts"), "utf8");
  assert.match(models, /MAX_ROUTINE_STEPS = 15/);
  assert.match(editor, /MAX_ROUTINE_STEPS/);
  assert.match(service, /clean\.length > MAX_ROUTINE_STEPS/);
});

test("morning and night routines use independent storage", async () => {
  const service = await readFile(path.join(root, "src/services/local/routine-service.ts"), "utf8");
  assert.match(service, /"shelflife\.routine"/);
  assert.match(service, /"shelflife\.routine\.night"/);
  assert.match(service, /nightStorage[^\n]+\[\]/);
  assert.match(service, /storageFor\(period: RoutinePeriod\)/);
});

test("data exports are restricted to ShelfCare storage", async () => {
  const exporter = await readFile(path.join(root, "src/features/auth/export-local-data.ts"), "utf8");
  const database = await readFile(path.join(root, "src/platform/shelfcare-database.ts"), "utf8");
  assert.match(database, /SHELFCARE_STORAGE_PREFIX = "shelflife\."/);
  assert.match(database, /startsWith\(SHELFCARE_STORAGE_PREFIX\)/);
  assert.match(exporter, /listShelfCareRecords/);
});

test("local records use IndexedDB with a local-storage migration and fallback", async () => {
  const database = await readFile(path.join(root, "src/platform/shelfcare-database.ts"), "utf8");
  const storage = await readFile(path.join(root, "src/platform/versioned-storage.ts"), "utf8");
  assert.match(database, /indexedDB\.open\(DATABASE_NAME, DATABASE_VERSION\)/);
  assert.match(database, /createObjectStore\(RECORD_STORE, \{ keyPath: "key" \}\)/);
  assert.match(database, /DATABASE_VERSION = 2/);
  assert.match(database, /DATABASE_MIGRATIONS/);
  assert.match(database, /createObjectStore\(IMAGE_STORE, \{ keyPath: "id" \}\)/);
  assert.match(database, /LOCAL_STORAGE_MIGRATION_KEY/);
  assert.match(database, /localStorage\.removeItem\(record\.key\)/);
  assert.match(database, /localStorage\.setItem\(key, value\)/);
  assert.match(storage, /readDatabaseRecord/);
  assert.match(storage, /writeDatabaseRecord/);
  assert.doesNotMatch(storage, /window\.localStorage/);
});
