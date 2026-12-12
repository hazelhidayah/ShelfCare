import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const read = (file) => readFile(path.join(root, file), "utf8");

test("visible CSS text never drops below the 12px floor", async () => {
  const css = await read("app/globals.css");
  const pixelSizes = [...css.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)px/g)].map((match) => Number(match[1]));
  assert.ok(pixelSizes.length > 0, "expected explicit font-size declarations");
  assert.deepEqual(pixelSizes.filter((size) => size < 12), []);
});

test("primary navigation and toggle controls expose their state", async () => {
  const page = await read("app/page.tsx");
  assert.match(page, /aria-current=\{activeTab === tab\.name \? "page"/);
  assert.match(page, /aria-pressed=\{filter === item\}/);
  assert.match(page, /aria-pressed=\{shelfLayout === "grid"\}/);
  assert.match(page, /aria-pressed=\{shelfLayout === "list"\}/);
  assert.match(page, /aria-label=\{tab\.name === "Add" \? "Add product"/);
  assert.match(page, /tab\.name !== "Add" && <small>/);
});

test("routine completion controls describe their actual action", async () => {
  const page = await read("app/page.tsx");
  assert.match(page, /step\.complete \? "Mark incomplete" : "Mark done"/);
  assert.match(page, /step\.complete \? "Done" : "Mark done"/);
  assert.doesNotMatch(page, /step\.complete \? "Done" : "Start"/);
});

test("mobile forms and shelf controls meet interaction floors", async () => {
  const css = await read("app/globals.css");
  assert.match(css, /\.bottom-sheet input,\.bottom-sheet select,\.bottom-sheet textarea,\.checkin-sheet textarea \{ font-size:16px; \}/);
  assert.match(css, /\.summary-expiry-button \{ min-height:44px; \}/);
  assert.match(css, /\.shelf-tools \.filters::-webkit-scrollbar \{ display:none; \}/);
});

test("today replaces its weekday letter with one marker", async () => {
  const page = await read("app/page.tsx");
  const css = await read("app/globals.css");
  assert.match(page, /isToday \? <i className="today-marker"/);
  assert.doesNotMatch(page, /calendarFeature\.today && <i/);
  assert.match(css, /\.week-strip \.today-marker/);
  assert.doesNotMatch(css, /\.week-strip button i/);
});

test("sheets trap focus, support Escape and confirm dirty dismissal", async () => {
  const controls = await read("src/ui/sheet-controls.tsx");
  assert.match(controls, /event\.key === "Escape"/);
  assert.match(controls, /event\.key !== "Tab"/);
  assert.match(controls, /Discard your unsaved changes\?/);
  assert.match(controls, /sheet-close-button/);
});

test("sheets lock and restore background scrolling", async () => {
  const page = await read("app/page.tsx");
  const controls = await read("src/ui/sheet-controls.tsx");
  const css = await read("app/globals.css");
  assert.match(page, /className=\{`mobile-content\$\{sheetOpen \? " sheet-open"/);
  assert.match(page, /inert=\{sheetOpen\}/);
  assert.match(controls, /focus\(\{ preventScroll: true \}\)/);
  assert.match(css, /\.mobile-content\.sheet-open[^}]*overflow-y:hidden/);
  assert.match(css, /\.mobile-content\.sheet-open[^}]*touch-action:none/);
  assert.match(css, /\.modal-backdrop[^}]*touch-action:none/);
  assert.match(css, /\.bottom-sheet[^}]*overscroll-behavior:contain/);
});

test("barcode lookup does not summon the mobile keyboard during its entrance", async () => {
  const scanner = await read("src/features/barcode/scanner-sheet.tsx");
  assert.doesNotMatch(scanner, /autoFocus/);
  assert.match(scanner, /inputMode="numeric"/);
});

test("reachable UI does not advertise unsupported online or notification features", async () => {
  const files = await Promise.all([
    read("app/page.tsx"),
    read("src/features/auth/account-sheet.tsx"),
    read("src/features/auth/preferences-sheets.tsx"),
    read("src/features/products/product-details-sheet.tsx"),
  ]);
  const source = files.join("\n");
  for (const phrase of ["Create account", "Sign in", "Enable notifications", "Reminder preferences", "Friends & community", "Set expiry reminder"]) {
    assert.doesNotMatch(source, new RegExp(phrase, "i"));
  }
  assert.match(source, /Browser-only storage/);
  assert.match(source, /Export my ShelfCare data/);
});

test("local exports remain namespaced and portable", async () => {
  const exporter = await read("src/features/auth/export-local-data.ts");
  const database = await read("src/platform/shelfcare-database.ts");
  assert.match(database, /SHELFCARE_STORAGE_PREFIX = "shelflife\."/);
  assert.match(exporter, /listShelfCareRecords/);
  assert.match(exporter, /formatVersion: 2/);
  assert.match(exporter, /listDatabaseImages/);
  assert.match(exporter, /application\/json/);
  assert.match(exporter, /shelfcare-backup-/);
});
