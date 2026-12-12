import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { writeStaticDeploymentFiles } from "./static-deployment-files.mjs";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const clientDirectory = path.join(root, "dist/client");
const indexPath = path.join(clientDirectory, "index.html");
const configuredOrigin = process.env.SHELFCARE_DEPLOY_ORIGIN || process.env.CF_PAGES_URL || "https://shelfcare.pages.dev";
const deployedOrigin = configuredOrigin.replace(/\/$/, "");
const html = (await readFile(indexPath, "utf8")).replaceAll("__SHELFCARE_ORIGIN__", deployedOrigin);

await Promise.all([
  writeFile(indexPath, html),
  writeFile(path.join(clientDirectory, "404.html"), html),
  writeStaticDeploymentFiles(clientDirectory),
]);

console.log(`Packaged ShelfCare for Cloudflare Pages at ${deployedOrigin}/`);
