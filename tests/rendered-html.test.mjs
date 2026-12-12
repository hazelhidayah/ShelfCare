import assert from "node:assert/strict";
import test from "node:test";
import { renderBuiltPage } from "../scripts/render-built-page.mjs";

test("server-renders the ShelfCare mobile shell", async () => {
  const response = await renderBuiltPage();
  assert.equal(response.status, 200);
  assert.match(response.headers["content-type"] ?? "", /^text\/html\b/i);
  const html = response.html;
  assert.match(html, /ShelfCare/);
  assert.match(html, /Your beauty shelf, cared for/);
  assert.match(html, /Opening your shelf…/);
  assert.doesNotMatch(html, /WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUNDAY|MONDAY|TUESDAY/);
  assert.match(html, /manifest\.webmanifest/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
});
