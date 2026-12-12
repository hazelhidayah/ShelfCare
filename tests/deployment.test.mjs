import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const root = path.resolve(new URL("..", import.meta.url).pathname);

test("GitHub Pages waits for the build artifact before deploying", async () => {
  const workflow = await readFile(path.join(root, ".github/workflows/deploy-pages.yml"), "utf8");
  assert.match(workflow, /^  build:\n/m);
  assert.match(workflow, /^  deploy:\n    needs: build\n/m);
  assert.match(workflow, /actions\/upload-pages-artifact@v5/);
  assert.match(workflow, /actions\/deploy-pages@v5/);
});

test("the static package supports Cloudflare Pages without changing the GitHub deployment", async () => {
  const packageJson = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));
  const packagingScript = await readFile(path.join(root, "scripts/build-cloudflare.mjs"), "utf8");
  const cloudflareHtml = await readFile(path.join(root, "cloudflare/index.html"), "utf8");

  assert.match(packageJson.scripts["build:cloudflare"], /vite\.cloudflare\.config\.ts/);
  assert.match(packagingScript, /process\.env\.CF_PAGES_URL/);
  assert.match(cloudflareHtml, /<div id="root"><\/div>/);
  assert.doesNotMatch(cloudflareHtml, /vinext\.navigationRuntime/);
});
