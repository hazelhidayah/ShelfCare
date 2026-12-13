import assert from "node:assert/strict";
import test from "node:test";
import { addMonths, daysUntilProductExpiry, localDateInputValue, productExpiryDate } from "../src/domain/product-life";
import { Product } from "../src/domain/models";

const product = (overrides: Partial<Product> = {}): Product => ({ id: "p1", name: "Serum", brand: "Brand", category: "Skincare", daysLeft: 100, tone: "coral", icon: "S", imageUrl: null, description: "", favourite: false, addedAt: "2026-01-01", ingredients: [], ...overrides });

test("calculates use-after-opening dates and clamps month-end dates", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(productExpiryDate(product({ openedOn: "2026-01-10", shelfLifeMonths: 6 })), "2026-07-10");
});

test("uses the earliest applicable product expiry date", () => {
  assert.equal(productExpiryDate(product({ expiresOn: "2026-12-01", openedOn: "2026-01-10", shelfLifeMonths: 6 })), "2026-07-10");
  assert.equal(daysUntilProductExpiry(product({ expiresOn: "2026-12-01" }), new Date(2026, 10, 30)), 1);
});

test("retains the legacy estimate when no real date is entered", () => {
  assert.equal(daysUntilProductExpiry(product({ daysLeft: 42 }), new Date(2026, 0, 1)), 42);
});

test("formats the opened date in the user's local timezone", () => {
  const previousTimezone = process.env.TZ;
  process.env.TZ = "Asia/Singapore";
  try {
    assert.equal(localDateInputValue(new Date("2026-12-13T16:30:00.000Z")), "2026-12-14");
  } finally {
    if (previousTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = previousTimezone;
  }
});
