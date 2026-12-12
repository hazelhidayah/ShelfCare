import { spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";

const root = path.resolve(new URL("..", import.meta.url).pathname);

async function availablePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  if (!port) throw new Error("Could not reserve a local port for the built ShelfCare worker.");
  return port;
}

export async function renderBuiltPage() {
  const port = await availablePort();
  const worker = spawn(process.execPath, [
    path.join(root, "node_modules/wrangler/bin/wrangler.js"),
    "dev",
    "--config",
    path.join(root, "dist/server/wrangler.json"),
    "--port",
    String(port),
    "--local",
    "--log-level",
    "error",
  ], { cwd: root, stdio: "ignore" });

  try {
    let lastError;
    for (let attempt = 0; attempt < 80; attempt += 1) {
      if (worker.exitCode !== null) throw new Error(`The built ShelfCare worker stopped with code ${worker.exitCode}.`);
      try {
        const response = await fetch(`http://127.0.0.1:${port}/`, { headers: { accept: "text/html" } });
        return {
          status: response.status,
          headers: Object.fromEntries(response.headers.entries()),
          html: await response.text(),
        };
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    throw lastError ?? new Error("The built ShelfCare worker did not start.");
  } finally {
    worker.kill("SIGTERM");
    await new Promise((resolve) => {
      if (worker.exitCode !== null) resolve();
      else worker.once("exit", resolve);
    });
  }
}
