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
  .replaceAll("/assets/", "./assets/")
  .replaceAll("/manifest.webmanifest", "./manifest.webmanifest")
  .replaceAll("/favicon.svg", "./favicon.svg")
  .replace(/https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\/og\.png/g, `${deployedOrigin}og.png`);

await Promise.all([
  writeFile(path.join(clientDirectory, "index.html"), html),
  writeFile(path.join(clientDirectory, "404.html"), html),
  writeStaticDeploymentFiles(clientDirectory),
]);

console.log(`Packaged ShelfCare for static hosting at ${deployedOrigin}`);
