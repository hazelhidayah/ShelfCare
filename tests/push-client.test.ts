import assert from "node:assert/strict";
import test from "node:test";
import { buildPushSchedule } from "../src/features/notifications/push-client";
import { Product } from "../src/domain/models";
import { addMonths, localDateInputValue } from "../src/domain/product-life";

const product = (overrides: Partial<Product> = {}): Product => ({
  id: "private-product-id",
  name: "Private serum name",
  brand: "Private brand",
  category: "Skincare",
  daysLeft: 100,
  tone: "coral",
  icon: "S",
  imageUrl: null,
  description: "private notes",
  favourite: false,
  addedAt: "2026-01-01",
  ingredients: ["private ingredient"],
  ...overrides,
});

test("push schedule has separate, opaque events for selected expiry dates", async () => {
  const printedDate = localDateInputValue(new Date(Date.now() + 20 * 86_400_000));
  const openedDate = localDateInputValue(new Date(Date.now() + 10 * 86_400_000));
  const schedule = await buildPushSchedule([
    product({ expiresOn: printedDate, openedOn: openedDate, shelfLifeMonths: 6, remindOnExpiry: true, remindAfterOpening: true }),
  ], { morningTime: "08:30", nightTime: null });

  assert.equal(schedule.expiry.length, 2);
  assert.equal(schedule.morningTime, "08:30");
  assert.equal(schedule.nightTime, null);
  assert.equal(schedule.timezone, Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  assert.ok(schedule.expiry.every((event) => event.dueAt > Date.now()));
  assert.ok(schedule.expiry.every((event) => !event.id.includes("private-product-id")));
  assert.notEqual(schedule.expiry[0]?.id, schedule.expiry[1]?.id);
});

test("push schedule excludes disabled and already-past reminders", async () => {
  const today = localDateInputValue();
  const schedule = await buildPushSchedule([
    product({ expiresOn: addMonths(today, -1), remindOnExpiry: true }),
    product({ id: "disabled", expiresOn: addMonths(today, 2), remindOnExpiry: false }),
  ], { morningTime: null, nightTime: null });

  assert.equal(schedule.expiry.length, 0);
});

test("same-day expiry choices are grouped into one push alert", async () => {
  const openedDate = localDateInputValue(new Date(Date.now() + 10 * 86_400_000));
  const printedDate = addMonths(openedDate, 6);
  const schedule = await buildPushSchedule([
    product({ expiresOn: printedDate, openedOn: openedDate, shelfLifeMonths: 6, remindOnExpiry: true, remindAfterOpening: true }),
  ], { morningTime: null, nightTime: null });

  assert.equal(schedule.expiry.length, 1);
});
