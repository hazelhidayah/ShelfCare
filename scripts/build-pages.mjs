import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const clientDirectory = path.join(root, "dist/client");
const workerUrl = pathToFileURL(path.join(root, "dist/server/index.js"));
workerUrl.searchParams.set("pages-package", String(Date.now()));

const { default: worker } = await import(workerUrl.href);
const response = await worker.fetch(
  new Request("http://localhost/", { headers: { accept: "text/html" } }),
  { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
  { waitUntil() {}, passThroughOnException() {} },
);

if (!response.ok) throw new Error(`Could not render the ShelfCare shell (${response.status})`);

const deployedOrigin = "https://hazelhidayah.github.io/ShelfCare/";
const html = (await response.text())
  .replaceAll("/assets/", "./assets/")
  .replaceAll("/manifest.webmanifest", "./manifest.webmanifest")
  .replaceAll("/favicon.svg", "./favicon.svg")
  .replaceAll("http://localhost:3000/og.png", `${deployedOrigin}og.png`);

const manifest = {
  name: "ShelfCare — Beauty Shelf Tracker",
  short_name: "ShelfCare",
  description: "Track makeup, skincare, routines, ingredients, and expiry dates.",
  start_url: "./",
  display: "standalone",
  background_color: "#fbf5f1",
  theme_color: "#6f7751",
  orientation: "portrait",
};

await Promise.all([
  writeFile(path.join(clientDirectory, "index.html"), html),
  writeFile(path.join(clientDirectory, "404.html"), html),
  writeFile(path.join(clientDirectory, "manifest.webmanifest"), JSON.stringify(manifest, null, 2)),
  writeFile(path.join(clientDirectory, ".nojekyll"), ""),
]);

console.log(`Packaged ShelfCare for GitHub Pages at ${deployedOrigin}`);
