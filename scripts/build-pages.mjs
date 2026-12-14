import { writeFile } from "node:fs/promises";
import path from "node:path";
import { renderBuiltPage } from "./render-built-page.mjs";
import { writeStaticDeploymentFiles } from "./static-deployment-files.mjs";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const clientDirectory = path.join(root, "dist/client");
const response = await renderBuiltPage();
if (response.status !== 200) throw new Error(`Could not render the ShelfCare shell (${response.status})`);

const githubPagesOrigin = "https://hazelhidayah.github.io/ShelfCare/";
const configuredOrigin = process.env.SHELFCARE_DEPLOY_ORIGIN || process.env.CF_PAGES_URL || githubPagesOrigin;
const deployedOrigin = `${configuredOrigin.replace(/\/$/, "")}/`;
const html = response.html
  // GitHub project pages are served from /ShelfCare/, so root-absolute
  // framework assets incorrectly resolve at https://hazelhidayah.github.io/.
  // Keep these relative to the deployed repository path. Cloudflare uses its
  // own build script and continues serving from the domain root.
  .replaceAll('="/_next/', '="./_next/')
  .replaceAll("='/_next/", "='./_next/")
  .replaceAll("/assets/", "./assets/")
  .replaceAll("/manifest.webmanifest", "./manifest.webmanifest")
  .replaceAll("/favicon.svg", "./favicon.svg")
  .replace(/https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/og\.png/g, `${deployedOrigin}og.png`);

if (/=(?:"|')\/_next\//.test(html)) {
  throw new Error("GitHub Pages output still contains root-absolute framework asset URLs.");
}

await Promise.all([
  writeFile(path.join(clientDirectory, "index.html"), html),
  writeFile(path.join(clientDirectory, "404.html"), html),
  writeStaticDeploymentFiles(clientDirectory),
]);

console.log(`Packaged ShelfCare for static hosting at ${deployedOrigin}`);
