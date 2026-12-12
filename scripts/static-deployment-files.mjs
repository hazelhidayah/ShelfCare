import { writeFile } from "node:fs/promises";
import path from "node:path";

const manifest = {
  name: "ShelfCare — Beauty Shelf Tracker",
  short_name: "ShelfCare",
  description: "Track makeup, skincare, routines, ingredients, and expiry dates.",
  start_url: "./",
  display: "standalone",
  background_color: "#fbf5f1",
  theme_color: "#fcfbfa",
  orientation: "portrait",
};

const securityHeaders = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`;

export async function writeStaticDeploymentFiles(clientDirectory) {
  await Promise.all([
    writeFile(path.join(clientDirectory, "manifest.webmanifest"), JSON.stringify(manifest, null, 2)),
    writeFile(path.join(clientDirectory, "_headers"), securityHeaders),
    writeFile(path.join(clientDirectory, ".nojekyll"), ""),
  ]);
}
